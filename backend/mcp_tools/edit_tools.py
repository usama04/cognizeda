"""
Edit tools - modify existing schematics and symbols.
"""
from typing import Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from db.ops.schematic_ops import SchematicOps
from db.ops.component_ops import ComponentOps
from services.kicad.schematic_service import SchematicService
import json
import urllib.parse
from settings import settings


async def edit_schematic_tool(
    db: AsyncSession,
    schematic_id: str,
    canvas_json: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Edit an existing schematic by updating its canvas data and regenerating KiCad file.
    
    Args:
        db: Database session
        schematic_id: ID of schematic to edit
        canvas_json: Updated canvas data with modifications
    
    Returns:
        Updated schematic with new KiCad file and widget URL
    """
    try:
        # Verify schematic exists
        schematic = await SchematicOps.get_by_id(db, schematic_id)
        if not schematic:
            return {
                "success": False,
                "error": "Schematic not found",
                "summary": f"Schematic {schematic_id} not found"
            }
        
        # Initialize service
        service = SchematicService(schematic.project_id)
        
        # Generate new KiCad file from updated canvas
        kicad_bytes = await service.create_schematic_from_canvas(
            canvas_data=canvas_json,
            page_size=schematic.page_size,
            db_session=db
        )
        
        # Save to S3
        s3_key = await service.save_schematic_to_s3(schematic_id, kicad_bytes)
        
        # Update database record
        updated_schematic = await SchematicOps.update(
            db,
            schematic_id,
            s3_file_path=s3_key,
            cached_data=canvas_json,
            version=schematic.version + 1
        )
        
        await db.commit()
        
        # Create widget URL with absolute base
        kicad_sch = kicad_bytes.decode('utf-8')
        public_base = (settings.public_base_url or "").rstrip("/")
        
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_path = f"/static/widgets/src/schematic-widget/index.html?data={widget_data}"
        widget_url = f"{public_base}{widget_path}" if public_base else widget_path
        
        return {
            "schematic_id": schematic_id,
            "kicad_sch": kicad_sch,
            "canvas_json": canvas_json,
            "widget_url": widget_url,
            "version": updated_schematic.version,
            "summary": f"Updated schematic '{schematic.name}' to version {updated_schematic.version}",
            "success": True
        }
    except Exception as e:
        await db.rollback()
        import traceback
        return {
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc(),
            "summary": f"Error editing schematic: {str(e)}"
        }


async def edit_symbol_tool(
    db: AsyncSession,
    component_id: str,
    canvas_json: Dict[str, Any],
    symbol_name: Optional[str] = None
) -> Dict[str, Any]:
    """
    Edit an existing symbol by updating its canvas data and regenerating KiCad symbol.
    
    Args:
        db: Database session
        component_id: ID of component/symbol to edit
        canvas_json: Updated symbol canvas with units, shapes, pins
        symbol_name: Optional new symbol name
    
    Returns:
        Updated component with new symbol data and widget URL
    """
    try:
        # Verify component exists
        component = await ComponentOps.get_by_id(db, component_id)
        if not component:
            return {
                "success": False,
                "error": "Component not found",
                "summary": f"Component {component_id} not found"
            }
        
        # Build KiCad symbol from canvas (same logic as design_symbol_tool)
        units_content = []
        name = symbol_name or component.symbol_name or component.name
        
        for unit_data in canvas_json.get('units', []):
            unit_name = unit_data.get('name', f"{name}_0_1")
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
  (symbol "{name}" (pin_names (offset 1.016)) (in_bom yes) (on_board yes)
    (property "Reference" "{props.get('Reference', component.reference_prefix)}" (id 0) (at 0 10 0)
      (effects (font (size 1.27 1.27))))
    (property "Value" "{props.get('Value', name)}" (id 1) (at 0 -10 0)
      (effects (font (size 1.27 1.27))))
    (property "Footprint" "{props.get('Footprint', '')}" (id 2) (at 0 0 0)
      (effects (font (size 1.27 1.27)) hide))
{chr(10).join(units_content)}
  )
)"""
        
        # Update component with new symbol data
        updated_component = await ComponentOps.update(
            db,
            component_id,
            symbol_data=kicad_sym,
            symbol_name=name
        )
        
        await db.commit()
        
        # Create widget URL with absolute base
        public_base = (settings.public_base_url or "").rstrip("/")
        
        widget_data = urllib.parse.quote(json.dumps(canvas_json))
        widget_path = f"/static/widgets/src/symbol-widget/index.html?data={widget_data}"
        widget_url = f"{public_base}{widget_path}" if public_base else widget_path
        
        return {
            "component_id": component_id,
            "kicad_sym": kicad_sym,
            "canvas_json": canvas_json,
            "widget_url": widget_url,
            "summary": f"Updated symbol '{name}'",
            "success": True
        }
    except Exception as e:
        await db.rollback()
        import traceback
        return {
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc(),
            "summary": f"Error editing symbol: {str(e)}"
        }

