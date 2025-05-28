from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from db.database import get_db
from db.ops import FootprintOps

router = APIRouter(prefix="/footprints", tags=["footprints"])


# Pydantic models
class FootprintCreate(BaseModel):
    name: str
    description: Optional[str] = None
    footprint_name: str
    library_name: str
    footprint_data: dict
    model_3d_path: Optional[str] = None
    properties: Optional[dict] = None
    width: Optional[float] = None
    height: Optional[float] = None
    pad_count: Optional[int] = None
    tags: Optional[List[str]] = None
    footprint_type: str = "smd"
    package_type: Optional[str] = None


class FootprintUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    properties: Optional[dict] = None
    model_3d_path: Optional[str] = None
    tags: Optional[List[str]] = None
    package_type: Optional[str] = None
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None


class FootprintResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    footprint_name: str
    library_name: str
    footprint_data: dict
    model_3d_path: Optional[str]
    properties: Optional[dict]
    width: Optional[float]
    height: Optional[float]
    pad_count: Optional[int]
    tags: Optional[List[str]]
    footprint_type: str
    package_type: Optional[str]
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


@router.post("/", response_model=FootprintResponse, status_code=status.HTTP_201_CREATED)
async def create_footprint(
    footprint: FootprintCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new footprint"""
    try:
        new_footprint = await FootprintOps.create(
            db,
            name=footprint.name,
            description=footprint.description,
            footprint_name=footprint.footprint_name,
            library_name=footprint.library_name,
            footprint_data=footprint.footprint_data,
            model_3d_path=footprint.model_3d_path,
            properties=footprint.properties,
            width=footprint.width,
            height=footprint.height,
            pad_count=footprint.pad_count,
            tags=footprint.tags,
            footprint_type=footprint.footprint_type,
            package_type=footprint.package_type
        )
        await db.commit()
        return new_footprint
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error creating footprint: {str(e)}"
        )


@router.get("/search", response_model=List[FootprintResponse])
async def search_footprints(
    search: Optional[str] = Query(None, description="Search term"),
    library_name: Optional[str] = Query(None, description="Filter by library"),
    footprint_type: Optional[str] = Query(None, description="Filter by type"),
    package_type: Optional[str] = Query(None, description="Filter by package"),
    pad_count_min: Optional[int] = Query(None, description="Minimum pad count"),
    pad_count_max: Optional[int] = Query(None, description="Maximum pad count"),
    tags: Optional[List[str]] = Query(None, description="Filter by tags"),
    is_active: bool = Query(True, description="Filter by active status"),
    is_verified: Optional[bool] = Query(None, description="Filter by verified status"),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db)
):
    """Search footprints with filters"""
    footprints = await FootprintOps.search(
        db,
        search_term=search,
        library_name=library_name,
        footprint_type=footprint_type,
        package_type=package_type,
        tags=tags,
        is_active=is_active,
        is_verified=is_verified,
        limit=limit,
        offset=offset
    )
    
    # Filter by pad count if specified
    if pad_count_min is not None or pad_count_max is not None:
        filtered = []
        for fp in footprints:
            if fp.pad_count is not None:
                if pad_count_min is not None and fp.pad_count < pad_count_min:
                    continue
                if pad_count_max is not None and fp.pad_count > pad_count_max:
                    continue
                filtered.append(fp)
        footprints = filtered
    
    return footprints


@router.get("/libraries", response_model=List[str])
async def list_libraries(
    db: AsyncSession = Depends(get_db)
):
    """List all footprint libraries"""
    libraries = await FootprintOps.get_libraries(db)
    return libraries


@router.get("/library/{library_name}", response_model=List[FootprintResponse])
async def get_library_footprints(
    library_name: str,
    is_active: bool = Query(True),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db)
):
    """Get all footprints in a library"""
    footprints = await FootprintOps.get_by_library(
        db,
        library_name,
        is_active=is_active,
        limit=limit,
        offset=offset
    )
    return footprints


@router.get("/by-pad-count/{pad_count}", response_model=List[FootprintResponse])
async def get_footprints_by_pad_count(
    pad_count: int,
    is_active: bool = Query(True),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db)
):
    """Get footprints with specific pad count"""
    footprints = await FootprintOps.get_by_pad_count(
        db,
        pad_count,
        is_active=is_active,
        limit=limit,
        offset=offset
    )
    return footprints


@router.get("/{footprint_id}", response_model=FootprintResponse)
async def get_footprint(
    footprint_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific footprint"""
    footprint = await FootprintOps.get_by_id(db, footprint_id)
    if not footprint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Footprint {footprint_id} not found"
        )
    return footprint


@router.put("/{footprint_id}", response_model=FootprintResponse)
async def update_footprint(
    footprint_id: str,
    footprint_update: FootprintUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a footprint"""
    try:
        updated_footprint = await FootprintOps.update(
            db,
            footprint_id,
            **footprint_update.dict(exclude_unset=True)
        )
        if not updated_footprint:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Footprint {footprint_id} not found"
            )
        await db.commit()
        return updated_footprint
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating footprint: {str(e)}"
        )


@router.delete("/{footprint_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_footprint(
    footprint_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a footprint (soft delete - sets is_active to False)"""
    try:
        success = await FootprintOps.delete(db, footprint_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Footprint {footprint_id} not found"
            )
        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error deleting footprint: {str(e)}"
        )


@router.post("/bulk", response_model=List[FootprintResponse])
async def bulk_create_footprints(
    footprints: List[FootprintCreate],
    db: AsyncSession = Depends(get_db)
):
    """Create multiple footprints at once"""
    try:
        # Convert to list of dicts
        footprints_data = [fp.dict() for fp in footprints]
        new_footprints = await FootprintOps.bulk_create(db, footprints_data)
        await db.commit()
        return new_footprints
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error creating footprints: {str(e)}"
        )


@router.post("/bulk-update", response_model=dict)
async def bulk_update_footprints(
    footprint_ids: List[str],
    update_data: FootprintUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update multiple footprints at once"""
    try:
        count = await FootprintOps.bulk_update(
            db,
            footprint_ids,
            **update_data.dict(exclude_unset=True)
        )
        await db.commit()
        return {"updated_count": count}
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating footprints: {str(e)}"
        ) 