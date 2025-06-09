from typing import List, Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, and_
from datetime import datetime

from db.models import Schematic


class SchematicOps:
    """Database operations for Schematic model"""
    
    @staticmethod
    async def create(session: AsyncSession, **kwargs) -> Schematic:
        """Create a new schematic"""
        schematic = Schematic(**kwargs)
        session.add(schematic)
        await session.flush()
        return schematic
    
    @staticmethod
    async def get_by_id(session: AsyncSession, schematic_id: str) -> Optional[Schematic]:
        """Get schematic by ID"""
        result = await session.execute(
            select(Schematic).where(Schematic.id == schematic_id)
        )
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_by_project(
        session: AsyncSession, 
        project_id: str
    ) -> List[Schematic]:
        """Get all schematics for a project"""
        result = await session.execute(
            select(Schematic)
            .where(Schematic.project_id == project_id)
            .order_by(Schematic.sheet_number)
        )
        return result.scalars().all()
    
    @staticmethod
    async def get_child_sheets(
        session: AsyncSession, 
        parent_sheet_id: str
    ) -> List[Schematic]:
        """Get all child sheets of a parent sheet"""
        result = await session.execute(
            select(Schematic)
            .where(Schematic.parent_sheet_id == parent_sheet_id)
            .order_by(Schematic.sheet_number)
        )
        return result.scalars().all()
    
    @staticmethod
    async def update(
        session: AsyncSession, 
        schematic_id: str, 
        **kwargs
    ) -> Optional[Schematic]:
        """Update schematic"""
        # Don't filter out cached_data even if it's None - we want to allow clearing it
        # Only filter out other None values
        update_data = {}
        for k, v in kwargs.items():
            if k == 'cached_data' or v is not None:
                update_data[k] = v
        
        update_data['updated_at'] = datetime.utcnow()
        
        # Debug logging
        print(f"Updating schematic {schematic_id} with data: {update_data}")
        
        # Increment version if schematic data is being updated
        if 's3_file_path' in update_data or 'cached_data' in update_data:
            schematic = await SchematicOps.get_by_id(session, schematic_id)
            if schematic:
                update_data['version'] = schematic.version + 1
        
        await session.execute(
            update(Schematic)
            .where(Schematic.id == schematic_id)
            .values(**update_data)
        )
        
        return await SchematicOps.get_by_id(session, schematic_id)
    
    @staticmethod
    async def delete(session: AsyncSession, schematic_id: str) -> bool:
        """Delete schematic and all child sheets"""
        # First delete all child sheets
        child_sheets = await SchematicOps.get_child_sheets(session, schematic_id)
        for child in child_sheets:
            await SchematicOps.delete(session, child.id)
        
        # Delete the schematic
        result = await session.execute(
            delete(Schematic).where(Schematic.id == schematic_id)
        )
        return result.rowcount > 0
    
    @staticmethod
    async def get_sheet_hierarchy(
        session: AsyncSession, 
        project_id: str
    ) -> Dict[str, Any]:
        """Get the complete sheet hierarchy for a project"""
        # Get all schematics for the project
        all_sheets = await SchematicOps.get_by_project(session, project_id)
        
        # Build hierarchy
        hierarchy = {}
        sheet_map = {sheet.id: sheet for sheet in all_sheets}
        
        # Find root sheets (no parent)
        root_sheets = [sheet for sheet in all_sheets if sheet.parent_sheet_id is None]
        
        def build_tree(sheet):
            children = [s for s in all_sheets if s.parent_sheet_id == sheet.id]
            return {
                "sheet": sheet,
                "children": [build_tree(child) for child in children]
            }
        
        hierarchy = {
            "root_sheets": [build_tree(sheet) for sheet in root_sheets],
            "total_sheets": len(all_sheets)
        }
        
        return hierarchy
    
    @staticmethod
    async def duplicate_sheet(
        session: AsyncSession,
        schematic_id: str,
        new_name: str,
        new_project_id: Optional[str] = None
    ) -> Schematic:
        """Duplicate a schematic sheet"""
        original = await SchematicOps.get_by_id(session, schematic_id)
        if not original:
            raise ValueError(f"Schematic {schematic_id} not found")
        
        # Create new schematic with copied data
        new_data = {
            "name": new_name,
            "description": original.description,
            "project_id": new_project_id or original.project_id,
            "cached_data": original.cached_data,
            "sheet_number": original.sheet_number,
            "parent_sheet_id": original.parent_sheet_id,
            "page_size": original.page_size,
            "orientation": original.orientation
        }
        
        return await SchematicOps.create(session, **new_data) 