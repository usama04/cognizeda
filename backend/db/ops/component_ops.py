from typing import List, Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, and_, or_, func, String
from datetime import datetime

from db.models import Component


class ComponentOps:
    """Database operations for Component model"""
    
    @staticmethod
    async def create(session: AsyncSession, **kwargs) -> Component:
        """Create a new component"""
        component = Component(**kwargs)
        session.add(component)
        await session.flush()
        return component
    
    @staticmethod
    async def get_by_id(session: AsyncSession, component_id: str) -> Optional[Component]:
        """Get component by ID"""
        result = await session.execute(
            select(Component).where(Component.id == component_id)
        )
        return result.scalar_one_or_none()
    
    @staticmethod
    async def get_by_symbol_name(
        session: AsyncSession, 
        symbol_name: str,
        library_name: Optional[str] = None
    ) -> Optional[Component]:
        """Get component by symbol name"""
        query = select(Component).where(Component.symbol_name == symbol_name)
        if library_name:
            query = query.where(Component.library_name == library_name)
        
        result = await session.execute(query)
        return result.scalar_one_or_none()
    
    @staticmethod
    async def search(
        session: AsyncSession,
        search_term: Optional[str] = None,
        library_name: Optional[str] = None,
        component_type: Optional[str] = None,
        tags: Optional[List[str]] = None,
        is_active: bool = True,
        is_verified: Optional[bool] = None,
        limit: int = 50,
        offset: int = 0
    ) -> List[Component]:
        """Search components by name, description, or tags"""
        search_query = select(Component)
        
        # Filter by active status
        if is_active is not None:
            search_query = search_query.where(Component.is_active == is_active)
        
        # Filter by verified status
        if is_verified is not None:
            search_query = search_query.where(Component.is_verified == is_verified)
        
        # Text search
        if search_term:
            search_pattern = f"%{search_term}%"
            search_query = search_query.where(
                or_(
                    Component.name.ilike(search_pattern),
                    Component.description.ilike(search_pattern),
                    Component.symbol_name.ilike(search_pattern),
                    Component.manufacturer_part_number.ilike(search_pattern),
                    func.cast(Component.tags, String).ilike(search_pattern)
                )
            )
        
        # Filter by library
        if library_name:
            search_query = search_query.where(Component.library_name == library_name)
        
        # Filter by type
        if component_type:
            search_query = search_query.where(Component.component_type == component_type)
        
        # Filter by tags
        if tags:
            # Check if any of the provided tags are in the component's tags
            tag_conditions = []
            for tag in tags:
                tag_conditions.append(func.cast(Component.tags, String).ilike(f"%{tag}%"))
            if tag_conditions:
                search_query = search_query.where(or_(*tag_conditions))
        
        # Order and paginate
        search_query = search_query.order_by(Component.name).limit(limit).offset(offset)
        
        result = await session.execute(search_query)
        return result.scalars().all()
    
    @staticmethod
    async def get_by_library(
        session: AsyncSession,
        library_name: str,
        is_active: bool = True,
        limit: int = 100,
        offset: int = 0
    ) -> List[Component]:
        """Get all components in a library"""
        query = select(Component).where(Component.library_name == library_name)
        
        if is_active is not None:
            query = query.where(Component.is_active == is_active)
            
        query = query.order_by(Component.name).limit(limit).offset(offset)
        
        result = await session.execute(query)
        return result.scalars().all()
    
    @staticmethod
    async def get_libraries(session: AsyncSession) -> List[str]:
        """Get list of all library names"""
        result = await session.execute(
            select(Component.library_name)
            .distinct()
            .where(Component.is_active == True)
            .order_by(Component.library_name)
        )
        return result.scalars().all()
    
    @staticmethod
    async def update(
        session: AsyncSession, 
        component_id: str, 
        **kwargs
    ) -> Optional[Component]:
        """Update component"""
        # Remove None values
        update_data = {k: v for k, v in kwargs.items() if v is not None}
        update_data['updated_at'] = datetime.utcnow()
        
        await session.execute(
            update(Component)
            .where(Component.id == component_id)
            .values(**update_data)
        )
        
        return await ComponentOps.get_by_id(session, component_id)
    
    @staticmethod
    async def delete(session: AsyncSession, component_id: str) -> bool:
        """Soft delete component by setting is_active to False"""
        result = await session.execute(
            update(Component)
            .where(Component.id == component_id)
            .values(is_active=False, updated_at=datetime.utcnow())
        )
        return result.rowcount > 0
    
    @staticmethod
    async def bulk_create(
        session: AsyncSession,
        components_data: List[Dict[str, Any]]
    ) -> List[Component]:
        """Bulk create components"""
        components = [Component(**data) for data in components_data]
        session.add_all(components)
        await session.flush()
        return components
    
    @staticmethod
    async def bulk_update(
        session: AsyncSession,
        component_ids: List[str],
        **kwargs
    ) -> int:
        """Bulk update components"""
        # Remove None values
        update_data = {k: v for k, v in kwargs.items() if v is not None}
        update_data['updated_at'] = datetime.utcnow()
        
        result = await session.execute(
            update(Component)
            .where(Component.id.in_(component_ids))
            .values(**update_data)
        )
        return result.rowcount
    
    @staticmethod
    async def verify_component(
        session: AsyncSession,
        component_id: str
    ) -> Optional[Component]:
        """Mark component as verified"""
        return await ComponentOps.update(
            session,
            component_id,
            is_verified=True
        )
    
    @staticmethod
    async def count(db: AsyncSession, is_active: bool = True) -> int:
        """Get count of components"""
        stmt = select(func.count(Component.id))
        if is_active is not None:
            stmt = stmt.where(Component.is_active == is_active)
        result = await db.execute(stmt)
        return result.scalar() or 0 