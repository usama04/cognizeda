from typing import List, Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, and_, or_, func, String
from datetime import datetime

from db.models import Footprint


class FootprintOps:
    """Database operations for Footprint model"""
    
    @staticmethod
    async def create(session: AsyncSession, **kwargs) -> Footprint:
        """Create a new footprint"""
        footprint = Footprint(**kwargs)
        session.add(footprint)
        await session.flush()
        return footprint
    
    @staticmethod
    async def get_by_id(session: AsyncSession, footprint_id: str) -> Optional[Footprint]:
        """Get footprint by ID"""
        result = await session.execute(
            select(Footprint).where(Footprint.id == footprint_id)
        )
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_by_footprint_name(
        session: AsyncSession, 
        footprint_name: str,
        library_name: Optional[str] = None
    ) -> Optional[Footprint]:
        """Get footprint by footprint name"""
        query = select(Footprint).where(Footprint.footprint_name == footprint_name)
        if library_name:
            query = query.where(Footprint.library_name == library_name)
        
        result = await session.execute(query)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def search(
        session: AsyncSession,
        search_term: Optional[str] = None,
        library_name: Optional[str] = None,
        footprint_type: Optional[str] = None,
        package_type: Optional[str] = None,
        tags: Optional[List[str]] = None,
        is_active: bool = True,
        is_verified: Optional[bool] = None,
        limit: int = 50,
        offset: int = 0
    ) -> List[Footprint]:
        """Search footprints by name, description, or tags"""
        search_query = select(Footprint)
        
        # Filter by active status
        if is_active is not None:
            search_query = search_query.where(Footprint.is_active == is_active)
        
        # Filter by verified status
        if is_verified is not None:
            search_query = search_query.where(Footprint.is_verified == is_verified)
        
        # Text search
        if search_term:
            search_pattern = f"%{search_term}%"
            search_query = search_query.where(
                or_(
                    Footprint.name.ilike(search_pattern),
                    Footprint.description.ilike(search_pattern),
                    Footprint.footprint_name.ilike(search_pattern),
                    Footprint.package_type.ilike(search_pattern),
                    func.cast(Footprint.tags, String).ilike(search_pattern)
                )
            )
        
        # Filter by library
        if library_name:
            search_query = search_query.where(Footprint.library_name == library_name)
        
        # Filter by footprint type
        if footprint_type:
            search_query = search_query.where(Footprint.footprint_type == footprint_type)
        
        # Filter by package type
        if package_type:
            search_query = search_query.where(Footprint.package_type == package_type)
        
        # Filter by tags
        if tags:
            # Check if any of the provided tags are in the footprint's tags
            tag_conditions = []
            for tag in tags:
                tag_conditions.append(func.cast(Footprint.tags, String).ilike(f"%{tag}%"))
            if tag_conditions:
                search_query = search_query.where(or_(*tag_conditions))
        
        # Order and paginate
        search_query = search_query.order_by(Footprint.name).limit(limit).offset(offset)
        
        result = await session.execute(search_query)
        return result.scalars().all()
    
    @staticmethod
    async def get_by_library(
        session: AsyncSession,
        library_name: str,
        is_active: bool = True,
        limit: int = 100,
        offset: int = 0
    ) -> List[Footprint]:
        """Get all footprints in a library"""
        query = select(Footprint).where(Footprint.library_name == library_name)
        
        if is_active is not None:
            query = query.where(Footprint.is_active == is_active)
            
        query = query.order_by(Footprint.name).limit(limit).offset(offset)
        
        result = await session.execute(query)
        return result.scalars().all()
    
    @staticmethod
    async def get_libraries(session: AsyncSession) -> List[str]:
        """Get list of all library names"""
        result = await session.execute(
            select(Footprint.library_name)
            .distinct()
            .where(Footprint.is_active == True)
            .order_by(Footprint.library_name)
        )
        return result.scalars().all()
    
    @staticmethod
    async def get_by_pad_count(
        session: AsyncSession,
        pad_count: int,
        footprint_type: Optional[str] = None,
        is_active: bool = True,
        limit: int = 50,
        offset: int = 0
    ) -> List[Footprint]:
        """Get footprints by pad count"""
        query = select(Footprint).where(Footprint.pad_count == pad_count)
        
        if is_active is not None:
            query = query.where(Footprint.is_active == is_active)
        
        if footprint_type:
            query = query.where(Footprint.footprint_type == footprint_type)
        
        query = query.order_by(Footprint.name).limit(limit).offset(offset)
        
        result = await session.execute(query)
        return result.scalars().all()
    
    @staticmethod
    async def update(
        session: AsyncSession, 
        footprint_id: str, 
        **kwargs
    ) -> Optional[Footprint]:
        """Update footprint"""
        # Remove None values
        update_data = {k: v for k, v in kwargs.items() if v is not None}
        update_data['updated_at'] = datetime.utcnow()
        
        await session.execute(
            update(Footprint)
            .where(Footprint.id == footprint_id)
            .values(**update_data)
        )
        
        return await FootprintOps.get_by_id(session, footprint_id)
    
    @staticmethod
    async def delete(session: AsyncSession, footprint_id: str) -> bool:
        """Soft delete footprint by setting is_active to False"""
        result = await session.execute(
            update(Footprint)
            .where(Footprint.id == footprint_id)
            .values(is_active=False, updated_at=datetime.utcnow())
        )
        return result.rowcount > 0
    
    @staticmethod
    async def bulk_create(
        session: AsyncSession,
        footprints_data: List[Dict[str, Any]]
    ) -> List[Footprint]:
        """Bulk create footprints"""
        footprints = [Footprint(**data) for data in footprints_data]
        session.add_all(footprints)
        await session.flush()
        return footprints
    
    @staticmethod
    async def bulk_update(
        session: AsyncSession,
        footprint_ids: List[str],
        **kwargs
    ) -> int:
        """Bulk update footprints"""
        # Remove None values
        update_data = {k: v for k, v in kwargs.items() if v is not None}
        update_data['updated_at'] = datetime.utcnow()
        
        result = await session.execute(
            update(Footprint)
            .where(Footprint.id.in_(footprint_ids))
            .values(**update_data)
        )
        return result.rowcount
    
    @staticmethod
    async def verify_footprint(
        session: AsyncSession,
        footprint_id: str
    ) -> Optional[Footprint]:
        """Mark footprint as verified"""
        return await FootprintOps.update(
            session,
            footprint_id,
            is_verified=True
        )
    
    @staticmethod
    async def count(db: AsyncSession, is_active: bool = True) -> int:
        """Get count of footprints"""
        stmt = select(func.count(Footprint.id))
        if is_active is not None:
            stmt = stmt.where(Footprint.is_active == is_active)
        result = await db.execute(stmt)
        return result.scalar() or 0 