from typing import List, Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, and_
from sqlalchemy.orm import selectinload
from datetime import datetime

from db.models import Project, Schematic, PCB


class ProjectOps:
    """Database operations for Project model"""
    
    @staticmethod
    async def create(session: AsyncSession, **kwargs) -> Project:
        """Create a new project"""
        project = Project(**kwargs)
        session.add(project)
        await session.flush()
        return project
    
    @staticmethod
    async def get_by_id(session: AsyncSession, project_id: str) -> Optional[Project]:
        """Get project by ID"""
        result = await session.execute(
            select(Project).where(Project.id == project_id)
        )
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_all(
        session: AsyncSession, 
        status: Optional[str] = 'active',
        limit: int = 100,
        offset: int = 0
    ) -> List[Project]:
        """Get all projects with optional filtering"""
        query = select(Project)
        if status:
            query = query.where(Project.status == status)
        query = query.order_by(Project.updated_at.desc()).limit(limit).offset(offset)
        
        result = await session.execute(query)
        return result.scalars().all()
    
    @staticmethod
    async def update(
        session: AsyncSession, 
        project_id: str, 
        **kwargs
    ) -> Optional[Project]:
        """Update project"""
        # Remove None values
        update_data = {k: v for k, v in kwargs.items() if v is not None}
        update_data['updated_at'] = datetime.utcnow()
        
        await session.execute(
            update(Project)
            .where(Project.id == project_id)
            .values(**update_data)
        )
        
        return await ProjectOps.get_by_id(session, project_id)
    
    @staticmethod
    async def delete(session: AsyncSession, project_id: str) -> bool:
        """Soft delete project by setting status to 'deleted'"""
        result = await session.execute(
            update(Project)
            .where(Project.id == project_id)
            .values(status='deleted', updated_at=datetime.utcnow())
        )
        return result.rowcount > 0
    
    @staticmethod
    async def get_with_schematics(
        session: AsyncSession, 
        project_id: str
    ) -> Optional[Dict[str, Any]]:
        """Get project with all its schematics"""
        project = await ProjectOps.get_by_id(session, project_id)
        if not project:
            return None
        
        # Get all schematics for this project
        schematics_result = await session.execute(
            select(Schematic)
            .where(Schematic.project_id == project_id)
            .order_by(Schematic.sheet_number)
        )
        schematics = schematics_result.scalars().all()
        
        return {
            "project": project,
            "schematics": schematics
        }
    
    @staticmethod
    async def get_with_pcbs(
        session: AsyncSession, 
        project_id: str
    ) -> Optional[Dict[str, Any]]:
        """Get project with all its PCBs"""
        project = await ProjectOps.get_by_id(session, project_id)
        if not project:
            return None
        
        # Get all PCBs for this project
        pcbs_result = await session.execute(
            select(PCB)
            .where(PCB.project_id == project_id)
            .order_by(PCB.created_at)
        )
        pcbs = pcbs_result.scalars().all()
        
        return {
            "project": project,
            "pcbs": pcbs
        }
    
    @staticmethod
    async def get_full_project(
        session: AsyncSession, 
        project_id: str
    ) -> Optional[Dict[str, Any]]:
        """Get project with all related data"""
        project = await ProjectOps.get_by_id(session, project_id)
        if not project:
            return None
        
        # Get schematics
        schematics_result = await session.execute(
            select(Schematic)
            .where(Schematic.project_id == project_id)
            .order_by(Schematic.sheet_number)
        )
        schematics = schematics_result.scalars().all()
        
        # Get PCBs
        pcbs_result = await session.execute(
            select(PCB)
            .where(PCB.project_id == project_id)
            .order_by(PCB.created_at)
        )
        pcbs = pcbs_result.scalars().all()
        
        return {
            "project": project,
            "schematics": schematics,
            "pcbs": pcbs
        } 