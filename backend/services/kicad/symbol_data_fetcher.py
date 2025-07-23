import logging
from typing import Optional, Dict, List, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import re

from db.models import Component

logger = logging.getLogger(__name__)

class SymbolDataFetcher:
    """
    Helper class to fetch symbol data from the database for components
    """
    
    @staticmethod
    def _parse_symbol_pins(symbol_data: str) -> List[Dict[str, Any]]:
        """Extracts pin information from a KiCad symbol string."""
        pins = []
        # Regex to find pins with name and number
        pin_pattern = re.compile(
            r'\(pin\s+(?P<type>\w+)\s+(?P<style>\w+)\s+'
            r'\(at\s+(?P<x>[\d\.\-]+)\s+(?P<y>[\d\.\-]+)\s+(?P<angle>[\d\.\-]+)\)\s+'
            r'\(length\s+(?P<length>[\d\.\-]+)\)\s+'
            r'\(name\s+"(?P<name>[^"]*)"\s*.*\)\s+'
            r'\(number\s+"(?P<number>[^"]*)"\s*.*\)'
        )
        for match in pin_pattern.finditer(symbol_data):
            pin_info = match.groupdict()
            pins.append({
                'number': pin_info['number'],
                'name': pin_info['name'],
                'position': {
                    'x': float(pin_info['x']),
                    'y': float(pin_info['y'])
                },
                'angle': float(pin_info['angle'])
            })
        return pins

    @staticmethod
    async def fetch_symbol_data_batch(
        component_ids: List[str], 
        db_session: AsyncSession
    ) -> Dict[str, Dict[str, Any]]:
        """
        Fetch symbol data and parsed pins for multiple components.
        Returns a dictionary mapping component_id to a dict with 'raw' and 'pins'.
        """
        try:
            if not component_ids:
                return {}
            
            stmt = select(Component).where(Component.id.in_(component_ids))
            result = await db_session.execute(stmt)
            components = result.scalars().all()
            
            symbol_data_map = {}
            for component in components:
                if component.symbol_data:
                    pins = SymbolDataFetcher._parse_symbol_pins(component.symbol_data)
                    symbol_data_map[str(component.id)] = {
                        "raw": component.symbol_data,
                        "pins": pins
                    }
                    logger.info(f"Fetched and parsed symbol data for component {component.id} ({component.name})")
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
    ) -> Optional[Dict[str, Any]]:
        """
        Fetch symbol data and parsed pins for a single component.
        """
        try:
            component = await db_session.get(Component, component_id)
            if component and component.symbol_data:
                logger.info(f"Fetched symbol_data for component {component.id} ({component.name})")
                pins = SymbolDataFetcher._parse_symbol_pins(component.symbol_data)
                return {
                    "raw": component.symbol_data,
                    "pins": pins
                }
            else:
                logger.warning(f"No symbol_data found for component {component_id}")
                return None
                
        except Exception as e:
            logger.error(f"Error fetching symbol data for {component_id}: {e}")
            return None
