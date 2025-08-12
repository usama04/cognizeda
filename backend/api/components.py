from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from db.database import get_db
from db.ops import ComponentOps

router = APIRouter(prefix="/components", tags=["components"])


# Pydantic models
class ComponentCreate(BaseModel):
    name: str
    description: Optional[str] = None
    symbol_name: str
    reference_prefix: str
    library_name: str
    symbol_data: str  # Raw KiCad symbol data as text
    properties: Optional[dict] = None
    datasheet_url: Optional[str] = None
    manufacturer: Optional[str] = None
    manufacturer_part_number: Optional[str] = None
    tags: Optional[List[str]] = None
    component_type: str = "generic"


class ComponentUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    symbol_data: Optional[str] = None  # Add this field to allow updating symbol data
    properties: Optional[dict] = None
    datasheet_url: Optional[str] = None
    manufacturer: Optional[str] = None
    manufacturer_part_number: Optional[str] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None


class ComponentResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    symbol_name: str
    reference_prefix: str
    library_name: str
    symbol_data: str  # Raw KiCad symbol data as text
    properties: Optional[dict]
    datasheet_url: Optional[str]
    manufacturer: Optional[str]
    manufacturer_part_number: Optional[str]
    tags: Optional[List[str]]
    component_type: str
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ComponentSearchParams(BaseModel):
    search: Optional[str] = None
    library_name: Optional[str] = None
    component_type: Optional[str] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = True
    is_verified: Optional[bool] = None
    limit: int = 100
    offset: int = 0


@router.post("/", response_model=ComponentResponse, status_code=status.HTTP_201_CREATED)
async def create_component(
    component: ComponentCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new component"""
    try:
        new_component = await ComponentOps.create(
            db,
            name=component.name,
            description=component.description,
            symbol_name=component.symbol_name,
            reference_prefix=component.reference_prefix,
            library_name=component.library_name,
            symbol_data=component.symbol_data,
            properties=component.properties,
            datasheet_url=component.datasheet_url,
            manufacturer=component.manufacturer,
            manufacturer_part_number=component.manufacturer_part_number,
            tags=component.tags,
            component_type=component.component_type
        )
        await db.commit()
        return new_component
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error creating component: {str(e)}"
        )


@router.get("/search", response_model=List[ComponentResponse])
async def search_components(
    search_query: Optional[str] = Query(None, description="Search term"),
    library_name: Optional[str] = Query(None, description="Filter by library"),
    component_type: Optional[str] = Query(None, description="Filter by type"),
    tags: Optional[List[str]] = Query(None, description="Filter by tags"),
    is_active: bool = Query(True, description="Filter by active status"),
    is_verified: Optional[bool] = Query(None, description="Filter by verified status"),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db)
):
    """Search components with filters"""
    components = await ComponentOps.search(
        db,
        search_term=search_query,
        library_name=library_name,
        component_type=component_type,
        tags=tags,
        is_active=is_active,
        is_verified=is_verified,
        limit=limit,
        offset=offset
    )
    return components


@router.get("/libraries", response_model=List[str])
async def list_libraries(
    db: AsyncSession = Depends(get_db)
):
    """List all component libraries"""
    libraries = await ComponentOps.get_libraries(db)
    return libraries


@router.get("/library/{library_name}", response_model=List[ComponentResponse])
async def get_library_components(
    library_name: str,
    is_active: bool = Query(True),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db)
):
    """Get all components in a library"""
    components = await ComponentOps.get_by_library(
        db,
        library_name,
        is_active=is_active,
        limit=limit,
        offset=offset
    )
    return components


@router.get("/{component_id}", response_model=ComponentResponse)
async def get_component(
    component_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific component"""
    component = await ComponentOps.get_by_id(db, component_id)
    if not component:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Component {component_id} not found"
        )
    return component


@router.put("/{component_id}", response_model=ComponentResponse)
async def update_component(
    component_id: str,
    component_update: ComponentUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a component"""
    try:
        updated_component = await ComponentOps.update(
            db,
            component_id,
            **component_update.dict(exclude_unset=True)
        )
        if not updated_component:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Component {component_id} not found"
            )
        await db.commit()
        return updated_component
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating component: {str(e)}"
        )


@router.delete("/{component_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_component(
    component_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a component (soft delete - sets is_active to False)"""
    try:
        success = await ComponentOps.delete(db, component_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Component {component_id} not found"
            )
        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error deleting component: {str(e)}"
        )


@router.post("/bulk", response_model=List[ComponentResponse])
async def bulk_create_components(
    components: List[ComponentCreate],
    db: AsyncSession = Depends(get_db)
):
    """Create multiple components at once"""
    try:
        # Convert to list of dicts
        components_data = [comp.dict() for comp in components]
        new_components = await ComponentOps.bulk_create(db, components_data)
        await db.commit()
        return new_components
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error creating components: {str(e)}"
        )


@router.post("/bulk-update", response_model=dict)
async def bulk_update_components(
    component_ids: List[str],
    update_data: ComponentUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update multiple components at once"""
    try:
        count = await ComponentOps.bulk_update(
            db,
            component_ids,
            **update_data.dict(exclude_unset=True)
        )
        await db.commit()
        return {"updated_count": count}
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating components: {str(e)}"
        )


@router.get("/search/suggestions", response_model=List[str])
async def get_search_suggestions(
    query: str = Query(..., min_length=1, description="Search query for suggestions"),
    limit: int = Query(10, ge=1, le=20),
    db: AsyncSession = Depends(get_db)
):
    """Get search suggestions based on component names, types, and tags"""
    suggestions = await ComponentOps.get_search_suggestions(db, query, limit)
    return suggestions


@router.get("/filters", response_model=dict)
async def get_search_filters(
    db: AsyncSession = Depends(get_db)
):
    """Get available filter options for search"""
    filters = await ComponentOps.get_search_filters(db)
    return filters


@router.get("/{component_id}/download")
async def download_component(
    component_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Download a component's KiCad symbol file"""
    component = await ComponentOps.get_by_id(db, component_id)
    if not component:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Component {component_id} not found"
        )
    
    # Create the KiCad symbol file content
    kicad_content = component.symbol_data
    
    # Generate proper filename using the component name (sanitized)
    safe_name = "".join(c for c in component.name if c.isalnum() or c in (' ', '-', '_')).rstrip()
    safe_name = safe_name.replace(' ', '_')
    filename = f"{safe_name}.kicad_sym"
    
    # Return the file as a download
    return Response(
        content=kicad_content,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Content-Type": "application/octet-stream"
        }
    ) 