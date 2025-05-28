from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from db.database import get_db
from db.ops import ProjectOps
from db.models import Project

router = APIRouter(prefix="/projects", tags=["projects"])


# Pydantic models for request/response
class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    project_type: str = "project"
    project_metadata: Optional[dict] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    project_metadata: Optional[dict] = None
    status: Optional[str] = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    project_type: str
    status: str
    version: int
    created_at: datetime
    updated_at: datetime
    project_metadata: Optional[dict]
    s3_project_folder: Optional[str]

    class Config:
        from_attributes = True


class ProjectWithRelations(ProjectResponse):
    schematics: Optional[List[dict]] = []
    pcbs: Optional[List[dict]] = []


@router.post("/", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    project: ProjectCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new project"""
    try:
        new_project = await ProjectOps.create(
            db,
            name=project.name,
            description=project.description,
            project_type=project.project_type,
            project_metadata=project.project_metadata or {},
            s3_project_folder=f"projects/{project.name.lower().replace(' ', '_')}"
        )
        await db.commit()
        return new_project
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error creating project: {str(e)}"
        )


@router.get("/", response_model=List[ProjectResponse])
async def list_projects(
    status: Optional[str] = "active",
    limit: int = 100,
    offset: int = 0,
    db: AsyncSession = Depends(get_db)
):
    """List all projects"""
    projects = await ProjectOps.get_all(db, status=status, limit=limit, offset=offset)
    return projects


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific project"""
    project = await ProjectOps.get_by_id(db, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {project_id} not found"
        )
    return project


@router.get("/{project_id}/full", response_model=ProjectWithRelations)
async def get_project_full(
    project_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get project with all related data"""
    result = await ProjectOps.get_full_project(db, project_id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {project_id} not found"
        )
    
    # Convert to response format
    project_data = ProjectWithRelations.from_orm(result["project"])
    project_data.schematics = [
        {
            "id": s.id,
            "name": s.name,
            "sheet_number": s.sheet_number,
            "updated_at": s.updated_at
        } for s in result["schematics"]
    ]
    project_data.pcbs = [
        {
            "id": p.id,
            "name": p.name,
            "width": p.width,
            "height": p.height,
            "updated_at": p.updated_at
        } for p in result["pcbs"]
    ]
    
    return project_data


@router.put("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: str,
    project_update: ProjectUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a project"""
    try:
        updated_project = await ProjectOps.update(
            db,
            project_id,
            **project_update.dict(exclude_unset=True)
        )
        if not updated_project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project {project_id} not found"
            )
        await db.commit()
        return updated_project
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error updating project: {str(e)}"
        )


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a project (soft delete)"""
    try:
        success = await ProjectOps.delete(db, project_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project {project_id} not found"
            )
        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error deleting project: {str(e)}"
        ) 