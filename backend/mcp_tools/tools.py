"""
MCP Tools — Execute structured requests from ChatGPT.
"""
from typing import Dict, List, Optional, Any
from sqlalchemy.ext.asyncio import AsyncSession
import json
import urllib.parse
from settings import settings
from services.kicad.schematic_service import SchematicService
from db.ops.component_ops import ComponentOps


async def search_components_tool(
    db: AsyncSession,
    query: Optional[str] = None,
    library_name: Optional[str] = None,
    component_type: Optional[str] = None,
    limit: int = 20
) -> Dict[str, Any]:
    """
    Search the component library for parts to use in schematics.
    
    Args:
        db: Database session
        query: Search term (e.g., "op-amp", "resistor", "LM358")
        library_name: Filter by KiCad library (e.g., "Device", "Amplifier")
        component_type: Filter by type (resistor, capacitor, ic, etc.)
        limit: Max results (default 20)
    
    Returns:
        {"components": [{id, name, description, reference_prefix, library_name}]}
    """
    try:
        results = await ComponentOps.search(
            db,
            search_term=query or "",
            library_name=library_name,
            component_type=component_type,
            limit=limit
        )
        
        # Convert to dicts
        components = []
        for comp in results:
            components.append({
                "id": str(comp.id),
                "name": comp.name,
                "description": comp.description or "",
                "reference_prefix": comp.reference_prefix or "U",
                "library_name": comp.library_name or "",
                "symbol_name": comp.symbol_name or comp.name,
                "datasheet_url": comp.datasheet_url or ""
            })
        
        return {"components": components, "success": True, "count": len(components)}
    except Exception as e:
        return {
            "components": [],
            "success": False,
            "error": str(e)
        }


async def design_schematic_tool(
    db: AsyncSession,
    canvas_json: Dict[str, Any],
    page_size: str = "A4"
) -> Dict[str, Any]:
    """
    Design a circuit schematic and generate KiCad .kicad_sch file.
    ChatGPT designs the circuit based on user requirements and provides canvas JSON.
    This tool converts it to KiCad format.
    
    Args:
        db: Database session for component lookups
        canvas_json: Canvas data with objects array and metadata (designed by ChatGPT)
        page_size: Paper size (A4, A3, Letter, etc.)
    
    Returns:
        {
            "kicad_sch": str (S-expression content),
            "canvas_json": dict (normalized),
            "summary": str
        }
    """
    try:
        # Use existing SchematicService (temp project for ChatGPT sessions)
        service = SchematicService(project_id="chatgpt-temp")
        
        # Call existing pipeline with DB session for component symbol lookup
        kicad_bytes = await service.create_schematic_from_canvas(
            canvas_data=canvas_json,
            page_size=page_size,
            db_session=db
        )
        
        kicad_sch = kicad_bytes.decode('utf-8')
        
        # Prepare widget URL with embedded data and absolute base
        
        public_base = (settings.public_base_url or "").rstrip("/")
        
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_path = f"/static/widgets/src/schematic-widget/index.html?data={widget_data}"
        widget_url = f"{public_base}{widget_path}" if public_base else widget_path
        
        return {
            "kicad_sch": kicad_sch,
            "canvas_json": canvas_json,
            "widget_url": widget_url,
            "summary": f"Generated schematic with {len(canvas_json.get('objects', []))} objects",
            "success": True
        }
    except Exception as e:
        import traceback
        return {
            "kicad_sch": None,
            "canvas_json": canvas_json,
            "summary": f"Error generating schematic: {str(e)}",
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc()
        }


async def design_symbol_tool(
    canvas_json: Dict[str, Any],
    symbol_name: str,
    reference: str = "U"
) -> Dict[str, Any]:
    """
    Design a component symbol and generate KiCad .kicad_sym file.
    ChatGPT designs the symbol based on datasheet/requirements and provides canvas JSON.
    This tool converts it to KiCad format.
    
    Args:
        canvas_json: Symbol canvas with units, shapes, pins (designed by ChatGPT)
        symbol_name: Name for the symbol
        reference: Reference designator prefix (U, R, C, etc.)
    
    Returns:
        {
            "kicad_sym": str (S-expression content),
            "canvas_json": dict,
            "summary": str
        }
    """
    try:
        # Build KiCad symbol manually (similar to existing symbols.py logic)
        units_content = []
        
        for unit_data in canvas_json.get('units', []):
            unit_name = unit_data.get('name', f"{symbol_name}_0_1")
            unit_lines = [f'    (symbol "{unit_name}"']
            
            # Add shapes
            for shape in unit_data.get('shapes', []):
                if shape['type'] == 'rectangle':
                    unit_lines.append(
                        f'      (rectangle (start {shape["start"][0]} {shape["start"][1]}) '
                        f'(end {shape["end"][0]} {shape["end"][1]})\n'
                        f'        (stroke (width {shape.get("stroke", {}).get("width", 0.254)}) '
                        f'(type {shape.get("stroke", {}).get("type", "default")})) '
                        f'(fill (type {shape.get("fill", {}).get("type", "none")}))\n      )'
                    )
                elif shape['type'] == 'circle':
                    unit_lines.append(
                        f'      (circle (center {shape["center"][0]} {shape["center"][1]}) '
                        f'(radius {shape["radius"]})\n'
                        f'        (stroke (width {shape.get("stroke", {}).get("width", 0.254)}) '
                        f'(type {shape.get("stroke", {}).get("type", "default")})) '
                        f'(fill (type {shape.get("fill", {}).get("type", "none")}))\n      )'
                    )
                elif shape['type'] == 'polyline' and shape.get('points'):
                    points_str = ' '.join([f'(xy {p[0]} {p[1]})' for p in shape['points']])
                    unit_lines.append(
                        f'      (polyline\n        (pts {points_str})\n'
                        f'        (stroke (width {shape.get("stroke", {}).get("width", 0.254)}) '
                        f'(type {shape.get("stroke", {}).get("type", "default")}))\n      )'
                    )
            
            # Add pins
            for pin in unit_data.get('pins', []):
                angle = pin.get('angle', 0)
                kicad_angle = (360 - angle) % 360 if angle != 0 else 0
                
                unit_lines.append(
                    f'      (pin {pin.get("electrical_type", "passive")} '
                    f'{pin.get("graphic_style", "line")} '
                    f'(at {pin["position"][0]} {pin["position"][1]} {kicad_angle}) '
                    f'(length {pin.get("length", 2.54)})\n'
                    f'        (name "{pin.get("name", "~")}" (effects (font (size 1.27 1.27))))\n'
                    f'        (number "{pin.get("number", "1")}" (effects (font (size 1.27 1.27))))\n      )'
                )
            
            unit_lines.append('    )')
            units_content.append('\n'.join(unit_lines))
        
        # Build full symbol
        props = canvas_json.get('properties', {})
        kicad_sym = f"""(kicad_symbol_lib (version 20211014) (generator "CognizEDA-MCP")
  (symbol "{symbol_name}" (pin_names (offset 1.016)) (in_bom yes) (on_board yes)
    (property "Reference" "{props.get('Reference', reference)}" (id 0) (at 0 10 0)
      (effects (font (size 1.27 1.27))))
    (property "Value" "{props.get('Value', symbol_name)}" (id 1) (at 0 -10 0)
      (effects (font (size 1.27 1.27))))
    (property "Footprint" "{props.get('Footprint', '')}" (id 2) (at 0 0 0)
      (effects (font (size 1.27 1.27)) hide))
{chr(10).join(units_content)}
  )
)"""
        
        # Prepare widget URL with embedded data and absolute base
        import urllib.parse
        from settings import settings
        public_base = (settings.public_base_url or "").rstrip("/")
        
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_path = f"/static/widgets/src/symbol-widget/index.html?data={widget_data}"
        widget_url = f"{public_base}{widget_path}" if public_base else widget_path
        
        return {
            "kicad_sym": kicad_sym,
            "canvas_json": canvas_json,
            "widget_url": widget_url,
            "summary": f"Generated symbol '{symbol_name}' with {len(canvas_json.get('units', []))} unit(s)",
            "success": True
        }
    except Exception as e:
        import traceback
        return {
            "kicad_sym": None,
            "canvas_json": canvas_json,
            "summary": f"Error generating symbol: {str(e)}",
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc()
        }

