import logging
from typing import Optional, Dict, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from db.models import Component

logger = logging.getLogger(__name__)

class SymbolDataFetcher:
    """
    Helper class to fetch symbol data from the database for components
    """
    
    @staticmethod
    async def fetch_symbol_data_batch(
        component_ids: List[str], 
        db_session: AsyncSession
    ) -> Dict[str, str]:
        """
        Fetch symbol data for multiple components in a single query
        
        Args:
            component_ids: List of component IDs to fetch
            db_session: Database session
            
        Returns:
            Dictionary mapping component_id to symbol_data
        """
        try:
            if not component_ids:
                return {}
            
            # Query all components at once
            stmt = select(Component).where(Component.id.in_(component_ids))
            result = await db_session.execute(stmt)
            components = result.scalars().all()
            
            # Build mapping
            symbol_data_map = {}
            for component in components:
                if component.symbol_data:
                    symbol_data_map[str(component.id)] = component.symbol_data
                    logger.info(f"Fetched symbol_data for component {component.id} ({component.name})")
                else:
                    logger.warning(f"Component {component.id} ({component.name}) has no symbol_data")
            
            logger.info(f"Fetched symbol data for {len(symbol_data_map)} out of {len(component_ids)} components")
            
            return symbol_data_map
            
        except Exception as e:
            logger.error(f"Error fetching symbol data batch: {e}")
            return {}
    
    @staticmethod
    async def fetch_symbol_data(
        component_id: str, 
        db_session: AsyncSession
    ) -> Optional[str]:
        """
        Fetch symbol data for a single component
        
        Args:
            component_id: Component ID
            db_session: Database session
            
        Returns:
            Symbol data string or None
        """
        try:
            component = await db_session.get(Component, component_id)
            if component and component.symbol_data:
                logger.info(f"Fetched symbol_data for component {component.id} ({component.name})")
                return component.symbol_data
            else:
                logger.warning(f"No symbol_data found for component {component_id}")
                return None
                
        except Exception as e:
            logger.error(f"Error fetching symbol data for {component_id}: {e}")
            return None
