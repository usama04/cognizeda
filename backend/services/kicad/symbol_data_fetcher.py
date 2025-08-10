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
    async def _parse_symbol_pins(symbol_data: str, component: Component, db_session: AsyncSession) -> List[Dict[str, Any]]:
        """Extracts pin information from a KiCad symbol string, handling extended symbols."""
        # Check if this is an extended symbol
        if '(extends "' in symbol_data:
            logger.info(f"Component {component.name} is an extended symbol, resolving parent pins")
            
            # Extract parent name from extends declaration
            extends_match = re.search(r'\(extends\s+"([^"]+)"\)', symbol_data)
            if extends_match:
                parent_name = extends_match.group(1)
                logger.info(f"Extended symbol {component.name} extends {parent_name}")
                
                # Get parent component from database - preferably from same library
                stmt = select(Component).where(
                    Component.name == parent_name,
                    Component.library_name == component.library_name
                )
                result = await db_session.execute(stmt)
                parent_component = result.scalar_one_or_none()
                
                # If not found in same library, try any library
                if not parent_component:
                    stmt = select(Component).where(Component.name == parent_name).limit(1)
                    result = await db_session.execute(stmt)
                    parent_component = result.scalar_one_or_none()
                
                if parent_component and parent_component.symbol_data:
                    logger.info(f"Found parent component {parent_name}, extracting pins")
                    # Recursively parse parent pins (in case parent is also extended)
                    return await SymbolDataFetcher._parse_symbol_pins(parent_component.symbol_data, parent_component, db_session)
                else:
                    logger.error(f"Parent component {parent_name} not found or has no symbol_data")
                    return []
            else:
                logger.error(f"No extends declaration found in extended symbol {component.name}")
                return []
        
        # Parse pins from regular symbol data
        pins = []
        # Updated regex to match actual KiCad pin format with nested effects
        # Example: (pin passive line (at -3.81 0 0) (length 2.54)
        #            (name "K" (effects (font (size 1.27 1.27))))
        #            (number "1" (effects (font (size 1.27 1.27))))
        #          )
        pin_pattern = re.compile(
            r'\(pin\s+(?P<type>\w+)\s+(?P<style>\w+)\s+'
            r'\(at\s+(?P<x>[\d\.\-]+)\s+(?P<y>[\d\.\-]+)\s+(?P<angle>[\d\.\-]+)\)\s*'
            r'\(length\s+(?P<length>[\d\.\-]+)\)\s*'
            r'(?:.*?)'  # Match any content between length and name (non-greedy)
            r'\(name\s+"(?P<name>[^"]*)"[^)]*\)\s*'  # Name with possible effects
            r'(?:.*?)'  # Match any content between name and number (non-greedy)
            r'\(number\s+"(?P<number>[^"]*)"[^)]*\)',  # Number with possible effects
            re.DOTALL  # Allow . to match newlines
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
        
        if pins:
            logger.info(f"Extracted {len(pins)} pins from {component.name}")
        else:
            logger.warning(f"No pins found in symbol data for {component.name}")
            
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
                    pins = await SymbolDataFetcher._parse_symbol_pins(component.symbol_data, component, db_session)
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
                pins = await SymbolDataFetcher._parse_symbol_pins(component.symbol_data, component, db_session)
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
