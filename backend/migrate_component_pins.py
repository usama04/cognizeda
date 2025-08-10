#!/usr/bin/env python3
"""
Migration script to re-parse pins for all existing components in the database
using the updated pin parsing logic that handles KiCad's nested effects format.
"""

import asyncio
import logging
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from db.database import dev_db_manager
from db.models import Component
from services.kicad.symbol_data_fetcher import SymbolDataFetcher

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

async def migrate_component_pins(db_session: AsyncSession):
    """
    Re-parse pins for all components with symbol_data.
    """
    try:
        # Get all components with symbol_data
        stmt = select(Component).where(Component.symbol_data.isnot(None))
        result = await db_session.execute(stmt)
        components = result.scalars().all()
        
        logger.info(f"Found {len(components)} components with symbol_data to migrate")
        
        success_count = 0
        error_count = 0
        no_pins_count = 0
        extended_count = 0
        
        for component in components:
            try:
                logger.info(f"Processing component: {component.name} (ID: {component.id})")
                
                # Check if it's an extended symbol
                if component.symbol_data and '(extends "' in component.symbol_data:
                    extended_count += 1
                    logger.info(f"  -> Extended symbol detected")
                
                # Re-parse pins using the updated parser
                pins = await SymbolDataFetcher._parse_symbol_pins(
                    component.symbol_data, 
                    component, 
                    db_session
                )
                
                if pins:
                    logger.info(f"  -> Parsed {len(pins)} pins")
                    # Log pin details for debugging
                    for pin in pins:
                        logger.debug(f"    Pin {pin['number']}: {pin['name']} at ({pin['position']['x']}, {pin['position']['y']})")
                    success_count += 1
                else:
                    logger.warning(f"  -> No pins found")
                    no_pins_count += 1
                
                # Note: The actual pin data update would happen through the schematic export
                # or when components are fetched. This migration verifies the parsing works.
                
            except Exception as e:
                logger.error(f"  -> Error processing component {component.name}: {e}")
                error_count += 1
        
        # Summary
        logger.info("\n" + "="*60)
        logger.info("Migration Summary:")
        logger.info(f"  Total components processed: {len(components)}")
        logger.info(f"  Successfully parsed: {success_count}")
        logger.info(f"  Extended symbols: {extended_count}")
        logger.info(f"  No pins found: {no_pins_count}")
        logger.info(f"  Errors: {error_count}")
        logger.info("="*60 + "\n")
        
        # List components with no pins (might indicate parsing issues)
        if no_pins_count > 0:
            logger.info("Components with no pins found:")
            for component in components:
                pins = await SymbolDataFetcher._parse_symbol_pins(
                    component.symbol_data, 
                    component, 
                    db_session
                )
                if not pins:
                    logger.info(f"  - {component.name} (Library: {component.library_name})")
        
    except Exception as e:
        logger.error(f"Migration failed: {e}")
        raise

async def main():
    """
    Run the migration.
    """
    logger.info("Starting component pin migration...")
    
    async with dev_db_manager.get_db() as db_session:
        await migrate_component_pins(db_session)
    
    logger.info("Migration completed!")

if __name__ == "__main__":
    asyncio.run(main())