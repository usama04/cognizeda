"""
View tools - render existing schematics and symbols from database.
"""
from typing import Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from db.ops.schematic_ops import SchematicOps
from db.ops.component_ops import ComponentOps
import json
import urllib.parse


async def view_schematic_tool(
    db: AsyncSession,
    schematic_id: str
) -> Dict[str, Any]:
    """
    View an existing schematic from the database.
    
    Args:
        db: Database session
        schematic_id: ID of schematic to view
    
    Returns:
        Widget URL to render the schematic
    """
    try:
        schematic = await SchematicOps.get_by_id(db, schematic_id)
        if not schematic:
            return {
                "widget_url": None,
                "summary": f"Schematic {schematic_id} not found",
                "success": False,
                "error": "Schematic not found"
            }
        
        # Get cached canvas data
        canvas_json = schematic.cached_data or {"objects": [], "metadata": {}}
        
        # Add metadata from schematic record
        if "metadata" not in canvas_json:
            canvas_json["metadata"] = {}
        canvas_json["metadata"]["title"] = schematic.name
        canvas_json["metadata"]["page_size"] = schematic.page_size
        
        # Create widget URL with absolute base
        from settings import settings
        public_base = (settings.public_base_url or "").rstrip("/")
        
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_path = f"/static/widgets/src/schematic-widget/index.html?data={widget_data}"
        widget_url = f"{public_base}{widget_path}" if public_base else widget_path
        
        component_count = len([obj for obj in canvas_json.get('objects', []) if obj.get('type') == 'component'])
        
        return {
            "widget_url": widget_url,
            "schematic_id": schematic_id,
            "name": schematic.name,
            "canvas_json": canvas_json,
            "summary": f"Viewing schematic '{schematic.name}' with {component_count} components",
            "success": True
        }
    except Exception as e:
        import traceback
        return {
            "widget_url": None,
            "summary": f"Error viewing schematic: {str(e)}",
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc()
        }


async def view_symbol_tool(
    db: AsyncSession,
    component_id: str
) -> Dict[str, Any]:
    """
    View an existing symbol from the database.
    
    Args:
        db: Database session
        component_id: ID of component/symbol to view
    
    Returns:
        Widget URL to render the symbol
    """
    try:
        component = await ComponentOps.get_by_id(db, component_id)
        if not component:
            return {
                "widget_url": None,
                "summary": f"Component {component_id} not found",
                "success": False,
                "error": "Component not found"
            }
        
        # Parse symbol_data to canvas format
        # For now, just create a simple representation
        canvas_json = {
            "units": [],
            "properties": {
                "Reference": component.reference_prefix or "U",
                "Value": component.name or "Symbol",
                "Footprint": ""
            }
        }
        
        # TODO: Parse component.symbol_data (KiCad format) to canvas format
        # For now, return basic info
        
        from settings import settings
        public_base = (settings.public_base_url or "").rstrip("/")
        
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_path = f"/static/widgets/src/symbol-widget/index.html?data={widget_data}"
        widget_url = f"{public_base}{widget_path}" if public_base else widget_path
        
        return {
            "widget_url": widget_url,
            "component_id": component_id,
            "name": component.name,
            "summary": f"Viewing symbol '{component.name}'",
            "success": True
        }
    except Exception as e:
        import traceback
        return {
            "widget_url": None,
            "summary": f"Error viewing symbol: {str(e)}",
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc()
        }

