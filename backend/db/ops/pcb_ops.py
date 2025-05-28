from typing import List, Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, and_
from datetime import datetime

from db.models import PCB


class PCBOps:
    """Database operations for PCB model"""
    
    @staticmethod
    async def create(session: AsyncSession, **kwargs) -> PCB:
        """Create a new PCB"""
        pcb = PCB(**kwargs)
        session.add(pcb)
        await session.flush()
        return pcb
    
    @staticmethod
    async def get_by_id(session: AsyncSession, pcb_id: str) -> Optional[PCB]:
        """Get PCB by ID"""
        result = await session.execute(
            select(PCB).where(PCB.id == pcb_id)
        )
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_by_project(
        session: AsyncSession, 
        project_id: str
    ) -> List[PCB]:
        """Get all PCBs for a project"""
        result = await session.execute(
            select(PCB)
            .where(PCB.project_id == project_id)
            .order_by(PCB.created_at.desc())
        )
        return result.scalars().all()
    
    @staticmethod
    async def update(
        session: AsyncSession, 
        pcb_id: str, 
        **kwargs
    ) -> Optional[PCB]:
        """Update PCB"""
        # Remove None values
        update_data = {k: v for k, v in kwargs.items() if v is not None}
        update_data['updated_at'] = datetime.utcnow()
        
        # Increment version if PCB data is being updated
        if 's3_file_path' in update_data or 'cached_data' in update_data:
            pcb = await PCBOps.get_by_id(session, pcb_id)
            if pcb:
                update_data['version'] = pcb.version + 1
        
        await session.execute(
            update(PCB)
            .where(PCB.id == pcb_id)
            .values(**update_data)
        )
        
        return await PCBOps.get_by_id(session, pcb_id)
    
    @staticmethod
    async def delete(session: AsyncSession, pcb_id: str) -> bool:
        """Delete PCB"""
        result = await session.execute(
            delete(PCB).where(PCB.id == pcb_id)
        )
        return result.rowcount > 0
    
    @staticmethod
    async def duplicate_pcb(
        session: AsyncSession,
        pcb_id: str,
        new_name: str,
        new_project_id: Optional[str] = None
    ) -> PCB:
        """Duplicate a PCB"""
        original = await PCBOps.get_by_id(session, pcb_id)
        if not original:
            raise ValueError(f"PCB {pcb_id} not found")
        
        # Create new PCB with copied data
        new_data = {
            "name": new_name,
            "description": original.description,
            "project_id": new_project_id or original.project_id,
            "cached_data": original.cached_data,
            "width": original.width,
            "height": original.height,
            "layer_count": original.layer_count,
            "design_rules": original.design_rules,
            "thickness": original.thickness,
            "finish": original.finish,
            "copper_weight": original.copper_weight
        }
        
        return await PCBOps.create(session, **new_data)
    
    @staticmethod
    async def update_preview(
        session: AsyncSession,
        pcb_id: str,
        preview_path: str
    ) -> Optional[PCB]:
        """Update PCB preview image path"""
        return await PCBOps.update(
            session, 
            pcb_id, 
            s3_preview_path=preview_path
        )
    
    @staticmethod
    async def update_dimensions(
        session: AsyncSession,
        pcb_id: str,
        width: float,
        height: float
    ) -> Optional[PCB]:
        """Update PCB dimensions"""
        return await PCBOps.update(
            session, 
            pcb_id, 
            width=width,
            height=height
        ) 