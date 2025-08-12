from typing import List, Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, and_, or_, func, String, case
from sqlalchemy.dialects.postgresql import JSONB
from datetime import datetime
import json
import logging

from db.models import Component

logger = logging.getLogger(__name__)

class ComponentOps:
    """Database operations for Component model"""
    
    @staticmethod
    def _improve_single_component_metadata(component_data: dict) -> dict:
        """Improve metadata for a single component based on reference prefix and name"""
        
        # Define mapping of reference prefixes to component info
        prefix_mappings = {
            'R': {'type': 'passive', 'tags': ['resistor', 'passive', 'electronic']},
            'C': {'type': 'passive', 'tags': ['capacitor', 'passive', 'electronic']},
            'L': {'type': 'passive', 'tags': ['inductor', 'coil', 'passive', 'electronic']},
            'D': {'type': 'semiconductor', 'tags': ['diode', 'semiconductor', 'electronic']},
            'Q': {'type': 'semiconductor', 'tags': ['transistor', 'semiconductor', 'electronic']},
            'U': {'type': 'ic', 'tags': ['integrated_circuit', 'ic', 'electronic']},
            'IC': {'type': 'ic', 'tags': ['integrated_circuit', 'ic', 'electronic']},
            'J': {'type': 'connector', 'tags': ['connector', 'interface', 'mechanical']},
            'K': {'type': 'connector', 'tags': ['connector', 'interface', 'mechanical']},
            'SW': {'type': 'switch', 'tags': ['switch', 'mechanical', 'interface']},
            'X': {'type': 'crystal', 'tags': ['crystal', 'oscillator', 'timing', 'electronic']},
            'T': {'type': 'transformer', 'tags': ['transformer', 'magnetic', 'power', 'electronic']},
            'PS': {'type': 'power', 'tags': ['power_supply', 'power', 'electronic']},
            'FL': {'type': 'filter', 'tags': ['filter', 'signal_processing', 'electronic']},
        }
        
        # Get reference prefix and component name
        ref_prefix = component_data.get('reference_prefix', '').upper()
        component_name = component_data.get('name', '').lower()
        component_type = component_data.get('component_type', 'generic')
        tags = component_data.get('tags', []) or []
        
        # Apply reference prefix mapping if component type is generic/basic and tags are empty
        if ref_prefix in prefix_mappings and (
            component_type in ['generic', 'basic'] or not tags
        ):
            mapping = prefix_mappings[ref_prefix]
            component_data['component_type'] = mapping['type']
            # Merge with existing tags, avoiding duplicates
            existing_tags = set(tags)
            new_tags = list(existing_tags.union(set(mapping['tags'])))
            component_data['tags'] = new_tags
        
        # Special handling for specific component names
        special_cases = [
            (['opamp', 'op_amp', 'operational_amplifier'], 'ic', ['op_amp', 'amplifier', 'ic', 'analog', 'electronic']),
            (['microcontroller', 'mcu'], 'ic', ['microcontroller', 'mcu', 'ic', 'processor', 'electronic']),
            (['stm32'], 'ic', ['microcontroller', 'mcu', 'stm32', 'arm', 'processor', 'electronic']),
            (['pic'], 'ic', ['microcontroller', 'mcu', 'pic', 'processor', 'electronic']),
            (['arduino'], 'ic', ['microcontroller', 'mcu', 'arduino', 'processor', 'electronic']),
            (['esp'], 'ic', ['microcontroller', 'mcu', 'esp', 'wifi', 'processor', 'electronic']),
            (['regulator', 'ldo'], 'ic', ['voltage_regulator', 'power', 'ic', 'electronic']),
            (['led'], 'semiconductor', ['led', 'light', 'diode', 'semiconductor', 'electronic']),
            (['photodiode'], 'semiconductor', ['photodiode', 'sensor', 'light', 'semiconductor', 'electronic']),
            (['sensor'], 'ic', ['sensor', 'measurement', 'ic', 'electronic']),
            (['crystal', 'xtal'], 'crystal', ['crystal', 'oscillator', 'timing', 'electronic']),
            (['capacitor', 'cap'], 'passive', ['capacitor', 'passive', 'electronic']),
            (['resistor', 'res'], 'passive', ['resistor', 'passive', 'electronic']),
            (['inductor'], 'passive', ['inductor', 'coil', 'passive', 'electronic']),
        ]
        
        # Check if component name matches any special cases
        for keywords, new_type, new_tags in special_cases:
            if any(keyword in component_name for keyword in keywords):
                # Only update if current info is generic
                if component_type in ['generic', 'basic'] or not tags:
                    component_data['component_type'] = new_type
                    existing_tags = set(component_data.get('tags', []) or [])
                    merged_tags = list(existing_tags.union(set(new_tags)))
                    component_data['tags'] = merged_tags
                break
        
        return component_data

    @staticmethod
    async def create(session: AsyncSession, **kwargs) -> Component:
        """Create a new component with improved metadata"""
        # Improve metadata before creating
        improved_data = ComponentOps._improve_single_component_metadata(kwargs)
        component = Component(**improved_data)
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
        """Get component by symbol name and optionally library name"""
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
        """Search components with intelligent ranking and relevance scoring"""
        
        # If no search term, use basic filtering
        if not search_term:
            search_query = select(Component)
            
            # Apply filters
            if is_active is not None:
                search_query = search_query.where(Component.is_active == is_active)
            if is_verified is not None:
                search_query = search_query.where(Component.is_verified == is_verified)
            if library_name:
                search_query = search_query.where(Component.library_name == library_name)
            if component_type:
                search_query = search_query.where(Component.component_type == component_type)
            if tags:
                tag_conditions = []
                for tag in tags:
                    tag_conditions.append(func.cast(Component.tags, String).ilike(f"%{tag}%"))
                if tag_conditions:
                    search_query = search_query.where(or_(*tag_conditions))
            
            search_query = search_query.order_by(Component.name).limit(limit).offset(offset)
            result = await session.execute(search_query)
            return result.scalars().all()
        
        # Smart search with relevance scoring
        search_term_lower = search_term.lower().strip()
        
        # Create relevance score using CASE statements for ranking
        relevance_score = (
            # Exact name match gets highest score (100)
            case(
                (func.lower(Component.name) == search_term_lower, 100),
                else_=0
            ) +
            # Name starts with search term (50)
            case(
                (func.lower(Component.name).startswith(search_term_lower), 50),
                else_=0
            ) +
            # Reference prefix exact match (40) - e.g., "R" -> resistors
            case(
                (func.lower(Component.reference_prefix) == search_term_lower, 40),
                else_=0
            ) +
            # Component type relevance (30)
            case(
                (func.lower(Component.component_type).like(f"%{search_term_lower}%"), 30),
                else_=0
            ) +
            # Symbol name starts with search term (25)
            case(
                (func.lower(Component.symbol_name).startswith(search_term_lower), 25),
                else_=0
            ) +
            # Name contains search term (but not at start) (15)
            case(
                (and_(
                    func.lower(Component.name).like(f"%{search_term_lower}%"),
                    ~func.lower(Component.name).startswith(search_term_lower)
                ), 15),
                else_=0
            ) +
            # Description contains search term (10)
            case(
                (func.lower(Component.description).like(f"%{search_term_lower}%"), 10),
                else_=0
            ) +
            # Tags contain search term (10)
            case(
                (func.lower(func.cast(Component.tags, String)).like(f"%{search_term_lower}%"), 10),
                else_=0
            ) +
            # Manufacturer part number contains search term (5)
            case(
                (func.lower(Component.manufacturer_part_number).like(f"%{search_term_lower}%"), 5),
                else_=0
            )
        ).label('relevance')
        
        # Build the search query with relevance scoring
        search_query = select(Component, relevance_score).where(relevance_score > 0)
        
        # Apply filters
        if is_active is not None:
            search_query = search_query.where(Component.is_active == is_active)
        if is_verified is not None:
            search_query = search_query.where(Component.is_verified == is_verified)
        if library_name:
            search_query = search_query.where(Component.library_name == library_name)
        if component_type:
            search_query = search_query.where(Component.component_type == component_type)
        if tags:
            tag_conditions = []
            for tag in tags:
                tag_conditions.append(func.cast(Component.tags, String).ilike(f"%{tag}%"))
            if tag_conditions:
                search_query = search_query.where(or_(*tag_conditions))
        
        # Order by relevance score (descending), then by name
        search_query = search_query.order_by(
            relevance_score.desc(),
            Component.name
        ).limit(limit).offset(offset)
        
        result = await session.execute(search_query)
        # Extract just the Component objects (not the relevance scores)
        return [row[0] for row in result.all()]
    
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
        """Bulk create components with improved metadata"""
        # Improve metadata for all components
        improved_components_data = [
            ComponentOps._improve_single_component_metadata(data) 
            for data in components_data
        ]
        components = [Component(**data) for data in improved_components_data]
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
    async def get_search_suggestions(
        session: AsyncSession,
        query: str,
        limit: int = 10
    ) -> List[str]:
        """Get search suggestions based on component data"""
        query_lower = query.lower()
        suggestions = []
        
        # Get component type suggestions
        type_result = await session.execute(
            select(Component.component_type)
            .distinct()
            .where(
                and_(
                    Component.component_type.ilike(f"%{query}%"),
                    Component.is_active == True
                )
            )
            .limit(limit)
        )
        suggestions.extend([row[0] for row in type_result.all()])
        
        # Get component name suggestions (prefixes)
        name_result = await session.execute(
            select(Component.name)
            .where(
                and_(
                    Component.name.ilike(f"{query}%"),
                    Component.is_active == True
                )
            )
            .order_by(Component.name)
            .limit(limit - len(suggestions))
        )
        suggestions.extend([row[0] for row in name_result.all()])
        
        # Get tag suggestions
        if len(suggestions) < limit:
            # This is a bit complex for JSON arrays, but we'll do our best
            tag_result = await session.execute(
                select(Component.tags)
                .where(
                    and_(
                        func.cast(Component.tags, String).ilike(f"%{query}%"),
                        Component.is_active == True,
                        Component.tags.isnot(None),
                        func.jsonb_array_length(func.cast(Component.tags, JSONB)) > 0
                    )
                )
                .limit(20)  # Get more to extract individual tags
            )
            
            # Extract individual tags that match
            for row in tag_result.all():
                if row[0]:  # tags is not None/empty
                    for tag in row[0]:
                        if query_lower in tag.lower() and tag not in suggestions:
                            suggestions.append(tag)
                            if len(suggestions) >= limit:
                                break
                    if len(suggestions) >= limit:
                        break
        
        # Remove duplicates while preserving order
        seen = set()
        unique_suggestions = []
        for item in suggestions:
            if item not in seen:
                seen.add(item)
                unique_suggestions.append(item)
        
        return unique_suggestions[:limit]
    
    @staticmethod
    async def get_search_filters(session: AsyncSession) -> dict:
        """Get available filter options for search"""
        
        # Get component types
        type_result = await session.execute(
            select(Component.component_type, func.count())
            .where(Component.is_active == True)
            .group_by(Component.component_type)
            .order_by(func.count().desc())
        )
        component_types = [{"value": row[0], "count": row[1]} for row in type_result.all()]
        
        # Get libraries
        library_result = await session.execute(
            select(Component.library_name, func.count())
            .where(Component.is_active == True)
            .group_by(Component.library_name)
            .order_by(Component.library_name)
        )
        libraries = [{"value": row[0], "count": row[1]} for row in library_result.all()]
        
        # Get manufacturers
        manufacturer_result = await session.execute(
            select(Component.manufacturer, func.count())
            .where(
                and_(
                    Component.is_active == True,
                    Component.manufacturer != None,
                    Component.manufacturer != ''
                )
            )
            .group_by(Component.manufacturer)
            .order_by(func.count().desc())
            .limit(50)  # Limit to top 50 manufacturers
        )
        manufacturers = [{"value": row[0], "count": row[1]} for row in manufacturer_result.all()]
        
        # Get reference prefixes
        prefix_result = await session.execute(
            select(Component.reference_prefix, func.count())
            .where(Component.is_active == True)
            .group_by(Component.reference_prefix)
            .order_by(func.count().desc())
        )
        reference_prefixes = [{"value": row[0], "count": row[1]} for row in prefix_result.all()]
        
        return {
            "component_types": component_types,
            "libraries": libraries,
            "manufacturers": manufacturers,
            "reference_prefixes": reference_prefixes,
            "verified_options": [
                {"value": True, "label": "Verified only"},
                {"value": False, "label": "Unverified only"},
                {"value": None, "label": "All"}
            ]
        }
    
    @staticmethod
    async def count(session: AsyncSession, is_active: bool = True) -> int:
        """Get count of components"""
        stmt = select(func.count(Component.id))
        if is_active is not None:
            stmt = stmt.where(Component.is_active == is_active)
        result = await session.execute(stmt)
        return result.scalar() or 0 