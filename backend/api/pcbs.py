from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from db.database import get_db
from db.ops import PCBOps
from services.kicad import KiCadService

router = APIRouter(prefix="/pcbs", tags=["pcbs"])


# Pydantic models
class PCBCreate(BaseModel):
    name: str
    description: Optional[str] = None
    project_id: str
    layer_count: int = 2
    thickness: float = 1.6
    finish: str = "HASL"
    copper_weight: float = 1.0


class PCBUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    design_rules: Optional[dict] = None
    thickness: Optional[float] = None
    finish: Optional[str] = None
    copper_weight: Optional[float] = None


class PCBResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    project_id: str
    s3_file_path: Optional[str]
    s3_preview_path: Optional[str]
    cached_data: Optional[dict]
    width: Optional[float]
    height: Optional[float]
    layer_count: int
    design_rules: Optional[dict]
    version: int
    thickness: float
    finish: str
    copper_weight: float
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


@router.post("/", response_model=PCBResponse, status_code=status.HTTP_201_CREATED)
async def create_pcb(
    pcb: PCBCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new PCB"""
    try:
        new_pcb = await PCBOps.create(
            db,
            name=pcb.name,
            description=pcb.description,
            project_id=pcb.project_id,
            layer_count=pcb.layer_count,
            thickness=pcb.thickness,
            finish=pcb.finish,
            copper_weight=pcb.copper_weight
        )
        await db.commit()
        return new_pcb
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error creating PCB: {str(e)}"
        )


@router.post("/{pcb_id}/upload", response_model=PCBResponse)
async def upload_pcb_file(
    pcb_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):
    """Upload a KiCad PCB file"""
    # Validate file type
    if not file.filename.endswith('.kicad_pcb'):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a .kicad_pcb file"
        )
    
    # Get the PCB
    pcb = await PCBOps.get_by_id(db, pcb_id)
    if not pcb:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"PCB {pcb_id} not found"
        )
    
    try:
        # Read file content
        content = await file.read()
        
        # Initialize KiCad service
        kicad_service = KiCadService(project_id=pcb.project_id)
        
        # Parse the PCB file
        pcb_data = await kicad_service.parse_pcb(content)
        
        # Save to S3
        s3_path = await kicad_service.save_pcb_to_s3(pcb_id, content)
        
        # Extract dimensions
        width = pcb_data.get("dimensions", {}).get("width", 0)
        height = pcb_data.get("dimensions", {}).get("height", 0)
        
        # Update PCB with file path and cached data
        updated_pcb = await PCBOps.update(
            db,
            pcb_id,
            s3_file_path=s3_path,
            cached_data=pcb_data,
            width=width,
            height=height,
            version=pcb.version + 1
        )
        
        await db.commit()
        return updated_pcb
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error uploading PCB: {str(e)}"
        )


@router.get("/project/{project_id}", response_model=List[PCBResponse])
async def list_project_pcbs(
    project_id: str,
    db: AsyncSession = Depends(get_db)
):
    """List all PCBs for a project"""
    pcbs = await PCBOps.get_by_project(db, project_id)
    return pcbs


@router.get("/{pcb_id}", response_model=PCBResponse)
async def get_pcb(
    pcb_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific PCB"""
    pcb = await PCBOps.get_by_id(db, pcb_id)
    if not pcb:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"PCB {pcb_id} not found"
        )
    return pcb


@router.get("/{pcb_id}/download")
async def download_pcb(
    pcb_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a presigned URL to download the PCB file"""
    pcb = await PCBOps.get_by_id(db, pcb_id)
    if not pcb:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"PCB {pcb_id} not found"
        )
    
    if not pcb.s3_file_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="PCB file not uploaded yet"
        )
    
    try:
        # Get presigned URL
        kicad_service = KiCadService(project_id=pcb.project_id)
        download_url = await kicad_service.s3_handler.get_presigned_url(
            pcb.s3_file_path,
            expiration=3600
        )
        
        return {"download_url": download_url, "filename": f"{pcb.name}.kicad_pcb"}
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating download URL: {str(e)}"
        )


@router.put("/{pcb_id}", response_model=PCBResponse)
async def update_pcb(
    pcb_id: str,
    pcb_update: PCBUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a PCB"""
    try:
        updated_pcb = await PCBOps.update(
            db,
            pcb_id,
            **pcb_update.dict(exclude_unset=True)
        )
        if not updated_pcb:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"PCB {pcb_id} not found"
            )
        await db.commit()
        return updated_pcb
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating PCB: {str(e)}"
        )


@router.delete("/{pcb_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_pcb(
    pcb_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a PCB"""
    try:
        # Delete associated S3 files
        pcb = await PCBOps.get_by_id(db, pcb_id)
        if pcb and pcb.s3_file_path:
            kicad_service = KiCadService(project_id=pcb.project_id)
            await kicad_service.s3_handler.delete_file(pcb.s3_file_path)
            if pcb.s3_preview_path:
                await kicad_service.s3_handler.delete_file(pcb.s3_preview_path)
        
        success = await PCBOps.delete(db, pcb_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"PCB {pcb_id} not found"
            )
        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error deleting PCB: {str(e)}"
        )


@router.post("/{pcb_id}/duplicate", response_model=PCBResponse)
async def duplicate_pcb(
    pcb_id: str,
    new_name: str,
    db: AsyncSession = Depends(get_db)
):
    """Duplicate a PCB"""
    try:
        new_pcb = await PCBOps.duplicate(db, pcb_id, new_name)
        if not new_pcb:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"PCB {pcb_id} not found"
            )
        
        # Copy S3 file if exists
        original_pcb = await PCBOps.get_by_id(db, pcb_id)
        if original_pcb and original_pcb.s3_file_path:
            kicad_service = KiCadService(project_id=new_pcb.project_id)
            
            # Get original file content
            content = await kicad_service.get_pcb_from_s3(original_pcb.s3_file_path)
            
            # Save to new location
            new_s3_path = await kicad_service.save_pcb_to_s3(new_pcb.id, content)
            
            # Update new PCB with S3 path
            await PCBOps.update(db, new_pcb.id, s3_file_path=new_s3_path)
        
        await db.commit()
        return new_pcb
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error duplicating PCB: {str(e)}"
        ) 