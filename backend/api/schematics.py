from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional, Dict, Any, Union
from pydantic import BaseModel
try:
    # Python 3.8+
    from typing import Literal
except ImportError:  # pragma: no cover
    # Fallback for very old typing, but project should be 3.8+
    from typing_extensions import Literal
from datetime import datetime

from db.database import get_db
from db.ops import SchematicOps, ProjectOps
from services.kicad.schematic_service import SchematicService

router = APIRouter(prefix="/schematics", tags=["schematics"])


# Pydantic models
class SchematicCreate(BaseModel):
    name: str
    description: Optional[str] = None
    project_id: str
    sheet_number: int = 1
    parent_sheet_id: Optional[str] = None
    page_size: str = "A4"
    orientation: str = "landscape"


class SchematicUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    sheet_number: Optional[int] = None
    page_size: Optional[str] = None
    orientation: Optional[str] = None
    cached_data: Optional[dict] = None


class SchematicResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    project_id: str
    s3_file_path: Optional[str]
    sheet_number: int
    parent_sheet_id: Optional[str]
    version: int
    page_size: str
    orientation: str
    created_at: datetime
    updated_at: datetime
    cached_data: Optional[dict]

    class Config:
        from_attributes = True


# ===== Canvas payload (permissive) =====
class Point(BaseModel):
    x: float
    y: float


class ComponentData(BaseModel):
    library_name: Optional[str] = None
    symbol_name: Optional[str] = None
    symbol_data: Optional[str] = None
    pins: Optional[List[Dict[str, Any]]] = None

    class Config:
        extra = 'allow'


class BaseCanvasObject(BaseModel):
    id: str
    type: str
    x: float
    y: float
    width: Optional[float] = 0
    height: Optional[float] = 0
    rotation: Optional[float] = 0

    class Config:
        extra = 'allow'


class ComponentObject(BaseCanvasObject):
    type: Literal['component']
    componentId: Optional[str] = None
    reference: Optional[str] = None
    value: Optional[str] = None
    mirror: Optional[str] = 'not_mirrored'
    componentData: Optional[ComponentData] = None


class WireObject(BaseCanvasObject):
    type: Literal['wire']
    points: List[Point]
    color: Optional[str] = None
    width: Optional[float] = None


class NetLabelObject(BaseCanvasObject):
    type: Literal['net_label']
    text: str


CanvasObject = Union[ComponentObject, WireObject, NetLabelObject, BaseCanvasObject]


class CanvasUpdateRequest(BaseModel):
    objects: List[CanvasObject]

    class Config:
        extra = 'allow'

@router.post("/", response_model=SchematicResponse, status_code=status.HTTP_201_CREATED)
async def create_schematic(
    schematic: SchematicCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new schematic"""
    try:
        # Verify project exists
        project = await ProjectOps.get_by_id(db, schematic.project_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project {schematic.project_id} not found"
            )
        
        new_schematic = await SchematicOps.create(
            db,
            **schematic.dict()
        )
        await db.commit()
        return new_schematic
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error creating schematic: {str(e)}"
        )


@router.post("/{schematic_id}/upload")
async def upload_schematic_file(
    schematic_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):
    """Upload a KiCad schematic file"""
    try:
        # Verify schematic exists
        schematic = await SchematicOps.get_by_id(db, schematic_id)
        if not schematic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Schematic {schematic_id} not found"
            )
        
        # Read file content
        content = await file.read()
        
        # Initialize KiCad service
        schematic_service = SchematicService(schematic.project_id)
        
        # Parse the schematic
        parsed_data = await schematic_service.parse_schematic(content)
        
        # Save to S3
        s3_key = await schematic_service.save_schematic_to_s3(schematic_id, content)
        
        # Update schematic record
        updated_schematic = await SchematicOps.update(
            db,
            schematic_id,
            s3_file_path=s3_key,
            cached_data=parsed_data
        )
        
        await db.commit()
        
        return {
            "message": "Schematic uploaded successfully",
            "s3_key": s3_key,
            "parsed_data": parsed_data
        }
        
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error uploading schematic: {str(e)}"
        )


@router.get("/project/{project_id}", response_model=List[SchematicResponse])
async def list_project_schematics(
    project_id: str,
    db: AsyncSession = Depends(get_db)
):
    """List all schematics for a project"""
    schematics = await SchematicOps.get_by_project(db, project_id)
    return schematics


@router.get("/{schematic_id}", response_model=SchematicResponse)
async def get_schematic(
    schematic_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific schematic"""
    schematic = await SchematicOps.get_by_id(db, schematic_id)
    if not schematic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Schematic {schematic_id} not found"
        )
    return schematic


@router.get("/{schematic_id}/download")
async def download_schematic(
    schematic_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Download schematic file"""
    try:
        schematic = await SchematicOps.get_by_id(db, schematic_id)
        if not schematic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Schematic {schematic_id} not found"
            )
        
        if not schematic.s3_file_path:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Schematic file not found"
            )
        
        # Get presigned URL for download
        schematic_service = SchematicService(schematic.project_id)
        presigned_url = await schematic_service.s3_handler.get_presigned_url(
            schematic.s3_file_path,
            expiration=3600
        )
        
        return {
            "download_url": presigned_url,
            "filename": f"{schematic.name}.kicad_sch"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error downloading schematic: {str(e)}"
        )


@router.get("/{schematic_id}/hierarchy")
async def get_schematic_hierarchy(
    schematic_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get schematic sheet hierarchy"""
    try:
        schematic = await SchematicOps.get_by_id(db, schematic_id)
        if not schematic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Schematic {schematic_id} not found"
            )
        
        hierarchy = await SchematicOps.get_sheet_hierarchy(db, schematic.project_id)
        return hierarchy
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error getting hierarchy: {str(e)}"
        )


@router.put("/{schematic_id}", response_model=SchematicResponse)
async def update_schematic(
    schematic_id: str,
    schematic_update: SchematicUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a schematic"""
    try:
        updated_schematic = await SchematicOps.update(
            db,
            schematic_id,
            **schematic_update.dict(exclude_unset=True)
        )
        if not updated_schematic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Schematic {schematic_id} not found"
            )
        await db.commit()
        return updated_schematic
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating schematic: {str(e)}"
        )


@router.delete("/{schematic_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_schematic(
    schematic_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a schematic and its child sheets"""
    try:
        success = await SchematicOps.delete(db, schematic_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Schematic {schematic_id} not found"
            )
        await db.commit()
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error deleting schematic: {str(e)}"
        )


@router.put("/{schematic_id}/canvas", response_model=SchematicResponse)
async def update_schematic_from_canvas(
    schematic_id: str,
    canvas_data: CanvasUpdateRequest,
    db: AsyncSession = Depends(get_db)
):
    """Update a schematic from canvas data by converting to KiCad format"""
    print(f"\n=== CANVAS ENDPOINT HIT ===")
    print(f"Schematic ID: {schematic_id}")
    # Normalize to plain dict for downstream services and logging
    try:
        data_dict: Dict[str, Any] = canvas_data.dict()  # Pydantic v1
    except Exception:
        # Fallback (Pydantic v2 uses model_dump)
        data_dict = getattr(canvas_data, 'model_dump', lambda: dict(canvas_data))()

    print(f"Canvas data keys: {list(data_dict.keys()) if data_dict else 'None'}")
    print(f"Canvas data type: {type(data_dict)}")
    
    try:
        # Verify schematic exists
        schematic = await SchematicOps.get_by_id(db, schematic_id)
        if not schematic:
            print(f"ERROR: Schematic {schematic_id} not found")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Schematic {schematic_id} not found"
            )
        
        print(f"Found schematic: {schematic.name}")
        
        # Initialize KiCad service
        schematic_service = SchematicService(schematic.project_id)
        
        # Convert canvas data to KiCad schematic format
        print(f"Converting canvas data to KiCad format...")
        print(f"Number of objects: {len(data_dict.get('objects', []))}")
        
        kicad_content = await schematic_service.create_schematic_from_canvas(
            data_dict,
            page_size=schematic.page_size,
            db_session=db
        )
        
        print(f"KiCad content generated, size: {len(kicad_content)} bytes")
        
        # Save to S3
        print(f"Saving to S3...")
        s3_key = await schematic_service.save_schematic_to_s3(schematic_id, kicad_content)
        print(f"Saved to S3 with key: {s3_key}")
        
        # Update schematic record with both S3 path and cached data
        print(f"Updating database record...")
        updated_schematic = await SchematicOps.update(
            db,
            schematic_id,
            s3_file_path=s3_key,
            cached_data=data_dict,
            version=schematic.version + 1  # Increment version
        )
        
        await db.commit()
        print("SUCCESS: Schematic updated with KiCad file and cached data")
        
        return updated_schematic
        
    except HTTPException:
        print("HTTPException occurred, re-raising")
        raise
    except Exception as e:
        print(f"ERROR in canvas endpoint: {str(e)}")
        print(f"Error type: {type(e)}")
        import traceback
        print(f"Traceback: {traceback.format_exc()}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating schematic from canvas: {str(e)}"
        ) 