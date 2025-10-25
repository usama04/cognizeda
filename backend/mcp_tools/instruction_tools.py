"""
Instruction tool - provide all schema and usage instructions to ChatGPT.
"""
from typing import Dict, Any
from mcp_tools.prompts import SCHEMATIC_DESIGN_INSTRUCTIONS, SYMBOL_DESIGN_INSTRUCTIONS


async def get_design_instructions_tool() -> Dict[str, Any]:
    """
    Get complete design instructions and schemas for CognizEDA.
    
    IMPORTANT: You MUST call this tool FIRST before using any design tools.
    This returns the required canvas JSON schemas and conventions you must follow.
    
    Returns:
        Complete instructions for schematic and symbol design.
    """
    return {
        "instructions": {
            "schematic_design": SCHEMATIC_DESIGN_INSTRUCTIONS,
            "symbol_design": SYMBOL_DESIGN_INSTRUCTIONS
        },
        "summary": "Design instructions retrieved. Follow these schemas exactly when calling design_schematic or design_symbol tools.",
        "success": True
    }


async def render_schematic_canvas_tool(canvas_json: Dict[str, Any]) -> Dict[str, Any]:
    """
    Render a schematic canvas for preview without generating KiCad files.
    Use this to show the current state of a circuit design.
    
    Args:
        canvas_json: Canvas data with objects array
    
    Returns:
        Widget URL for visual display
    """
    import json
    import urllib.parse
    
    try:
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_url = f"/static/widgets/src/schematic-widget/index.html?data={widget_data}"
        
        component_count = len([obj for obj in canvas_json.get('objects', []) if obj.get('type') == 'component'])
        wire_count = len([obj for obj in canvas_json.get('objects', []) if obj.get('type') == 'wire'])
        
        return {
            "widget_url": widget_url,
            "canvas_json": canvas_json,
            "summary": f"Rendered schematic: {component_count} components, {wire_count} wires",
            "success": True
        }
    except Exception as e:
        return {
            "widget_url": None,
            "summary": f"Error rendering canvas: {str(e)}",
            "success": False,
            "error": str(e)
        }


async def render_symbol_canvas_tool(canvas_json: Dict[str, Any]) -> Dict[str, Any]:
    """
    Render a symbol canvas for preview without generating KiCad files.
    Use this to show the current state of a symbol design.
    
    Args:
        canvas_json: Symbol canvas with units array
    
    Returns:
        Widget URL for visual display
    """
    import json
    import urllib.parse
    
    try:
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_url = f"/static/widgets/src/symbol-widget/index.html?data={widget_data}"
        
        pin_count = sum(len(unit.get('pins', [])) for unit in canvas_json.get('units', []))
        
        return {
            "widget_url": widget_url,
            "canvas_json": canvas_json,
            "summary": f"Rendered symbol: {len(canvas_json.get('units', []))} units, {pin_count} pins",
            "success": True
        }
    except Exception as e:
        return {
            "widget_url": None,
            "summary": f"Error rendering symbol: {str(e)}",
            "success": False,
            "error": str(e)
        }

