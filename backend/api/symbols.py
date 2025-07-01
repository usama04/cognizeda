from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Body
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from kiutils.symbol import SymbolLib, Symbol
from kiutils.items.common import Position
import tempfile
import logging
import uuid
import re

from db.database import get_db
from db.ops.component_ops import ComponentOps
from services.storage.s3_file_handler import S3FileHandler

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/symbols", tags=["symbols"])


class SymbolGenerateRequest(BaseModel):
    """Request model for symbol generation from canvas data"""
    canvas_data: Dict[str, Any]
    symbol_name: str
    reference: str = "U"
    value: str = ""


@router.post("/generate-kicad-symbol")
async def generate_kicad_symbol(
    request: SymbolGenerateRequest,
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Generate a KiCad symbol file from canvas data
    
    Args:
        request: Symbol generation request with canvas data
        db: Database session
        
    Returns:
        Dict with symbol content and metadata
    """
    try:
        # Generate KiCad symbol file manually since kiutils has limited symbol support
        # Build the symbol content as a string in KiCad format
        
        units_content = []
        
        if request.canvas_data.get('units'):
            for unit_data in request.canvas_data['units']:
                unit_name = unit_data.get('name', f"{request.symbol_name}_0_1")
                unit_lines = [f'    (symbol "{unit_name}"']
                
                # Add shapes
                if unit_data.get('shapes'):
                    for shape in unit_data['shapes']:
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
                if unit_data.get('pins'):
                    for pin in unit_data['pins']:
                        angle = pin.get('angle', 0)
                        # Convert angle for KiCad (0=right, 90=up, 180=left, 270=down)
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
        
        # Build complete symbol file
        symbol_content = f'''(kicad_symbol_lib (version 20211014) (generator cognizeda)
  (symbol "{request.symbol_name}" (pin_names (offset 1.016)) (in_bom yes) (on_board yes)
    (property "Reference" "{request.reference}" (id 0) (at 0 0 0)
      (effects (font (size 1.27 1.27))))
    (property "Value" "{request.value or request.symbol_name}" (id 1) (at 0 -2.54 0)
      (effects (font (size 1.27 1.27))))
    (property "Footprint" "" (id 2) (at 0 0 0)
      (effects (font (size 1.27 1.27)) hide))
    (property "Datasheet" "" (id 3) (at 0 0 0)
      (effects (font (size 1.27 1.27)) hide))
{''.join(units_content)}
  )
)'''
        
        return {
            "success": True,
            "symbol_content": symbol_content,
            "symbol_name": request.symbol_name,
            "message": "Symbol generated successfully"
        }
        
    except Exception as e:
        logger.error(f"Error generating symbol: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate symbol: {str(e)}"
        )


@router.post("/parse-canvas-to-kicad")
async def parse_canvas_to_kicad(
    canvas_data: Dict[str, Any],
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Parse canvas data and convert to KiCad symbol format
    
    This endpoint takes the raw canvas objects and converts them to
    the structured format expected by the symbol generator.
    """
    try:
        # Extract symbol metadata
        symbol_name = canvas_data.get('symbol_name', 'Symbol')
        reference = canvas_data.get('reference', 'U')
        value = canvas_data.get('value', symbol_name)
        
        # Log the incoming canvas objects for debugging
        logger.info(f"Canvas objects received: {len(canvas_data.get('objects', []))} objects")
        for obj in canvas_data.get('objects', []):
            if obj.get('type') == 'polyline':
                logger.info(f"Polyline object: points={obj.get('points')}")
            elif obj.get('type') == 'rectangle':
                logger.info(f"Rectangle: x={obj['x']}, y={obj['y']}, w={obj.get('width')}, h={obj.get('height')}")
            elif obj.get('type') == 'pin':
                logger.info(f"Pin: x={obj['x']}, y={obj['y']}, rotation={obj.get('rotation')}")
        
        # Find bounding box of all objects to center the symbol
        min_x, min_y = float('inf'), float('inf')
        max_x, max_y = float('-inf'), float('-inf')
        
        # First pass: find bounds
        for obj in canvas_data.get('objects', []):
            if obj['type'] in ['rectangle', 'circle', 'pin', 'text', 'polyline', 'arc']:
                x, y = obj['x'], obj['y']
                
                if obj['type'] == 'rectangle':
                    # Rectangle coordinates
                    min_x = min(min_x, x)
                    min_y = min(min_y, y)
                    max_x = max(max_x, x + obj.get('width', 0))
                    max_y = max(max_y, y + obj.get('height', 0))
                elif obj['type'] == 'pin':
                    # Pin extends from its position
                    length = obj.get('properties', {}).get('length', 20)
                    rotation = obj.get('rotation', 0)
                    
                    # Calculate pin endpoints based on rotation
                    if rotation == 0:  # Right
                        min_x = min(min_x, x - length)
                        max_x = max(max_x, x)
                    elif rotation == 90:  # Down
                        min_y = min(min_y, y)
                        max_y = max(max_y, y + length)
                    elif rotation == 180:  # Left
                        min_x = min(min_x, x)
                        max_x = max(max_x, x + length)
                    elif rotation == 270:  # Up
                        min_y = min(min_y, y - length)
                        max_y = max(max_y, y)
                    
                    min_y = min(min_y, y - 5)
                    max_y = max(max_y, y + 5)
                else:
                    # Simple bounds for other objects
                    min_x = min(min_x, x - 10)
                    min_y = min(min_y, y - 10)
                    max_x = max(max_x, x + 10)
                    max_y = max(max_y, y + 10)
        
        # Calculate center offset
        center_x = (min_x + max_x) / 2
        center_y = (min_y + max_y) / 2
        
        # KiCad uses mils (1/1000 inch), 100 mils = 2.54mm
        # Frontend: 1 pixel = 0.254mm (as per backend conversion)
        # Therefore: 100 mil = 2.54mm = 10 pixels
        # Canvas grid is 10 pixels = 100 mil for main grid
        SCALE = 10.0
        
        # Grid snapping function to ensure KiCad compatibility
        def snap_to_kicad_grid(value, grid_mil=25):
            """Snap value to nearest KiCad grid point (25 mil precision)"""
            # Convert to mils, snap, and convert back
            mils = value * 100  # Convert from KiCad units to mils
            snapped_mils = round(mils / grid_mil) * grid_mil
            return snapped_mils / 100  # Convert back to KiCad units
        
        # Group objects by type
        rectangles = []
        circles = []
        polylines = []
        pins = []
        texts = []
        
        for obj in canvas_data.get('objects', []):
            obj_type = obj.get('type')
            
            if obj_type == 'rectangle':
                # Convert rectangle coordinates and center
                x1 = (obj['x'] - center_x) / SCALE
                y1 = -(obj['y'] - center_y) / SCALE  # Invert Y - KiCad has Y increasing upward
                x2 = (obj['x'] + obj.get('width', 0) - center_x) / SCALE
                y2 = -(obj['y'] + obj.get('height', 0) - center_y) / SCALE
                
                rectangles.append({
                    'type': 'rectangle',
                    'start': [x1, y1],
                    'end': [x2, y2],
                    'stroke': {'width': 0.254, 'type': 'default'},
                    'fill': {'type': 'none'}
                })
            
            elif obj_type == 'circle':
                # Convert circle center and radius
                cx = (obj['x'] - center_x) / SCALE
                cy = -(obj['y'] - center_y) / SCALE
                radius = obj.get('properties', {}).get('radius', 5) / SCALE
                
                circles.append({
                    'type': 'circle',
                    'center': [cx, cy],
                    'radius': radius,
                    'stroke': {'width': 0.254, 'type': 'default'},
                    'fill': {'type': 'none'}
                })
            
            elif obj_type == 'polyline' and obj.get('points'):
                # Convert polyline points
                points = []
                for pt in obj['points']:
                    px = (pt['x'] - center_x) / SCALE
                    py = -(pt['y'] - center_y) / SCALE
                    points.append([px, py])
                
                # Log the points for debugging
                logger.info(f"Polyline points after conversion: {points}")
                
                polylines.append({
                    'type': 'polyline',
                    'points': points,
                    'stroke': {'width': 0.254, 'type': 'default'}
                })
            
            elif obj_type == 'pin':
                # Convert pin position
                px = (obj['x'] - center_x) / SCALE
                py = -(obj['y'] - center_y) / SCALE
                
                # Snap pin position to KiCad grid (25 mil precision)
                px = snap_to_kicad_grid(px)
                py = snap_to_kicad_grid(py)
                
                # Get pin properties
                props = obj.get('properties', {})
                pin_length = props.get('length', 20) / SCALE  # Convert from pixels
                
                # Pin angle in KiCad is the direction the pin extends FROM its position
                # For a pin on the left side pointing left, canvas has 180, but KiCad needs 0
                # For a pin on the right side pointing right, canvas has 0, but KiCad needs 180
                canvas_angle = obj.get('rotation', 0)
                
                # Invert the angle because KiCad angles point INTO the symbol
                if canvas_angle == 0:  # Right in canvas -> extends left in KiCad
                    kicad_angle = 180
                elif canvas_angle == 90:  # Down in canvas -> extends up in KiCad
                    kicad_angle = 90
                elif canvas_angle == 180:  # Left in canvas -> extends right in KiCad
                    kicad_angle = 0
                elif canvas_angle == 270:  # Up in canvas -> extends down in KiCad  
                    kicad_angle = 270
                else:
                    kicad_angle = (canvas_angle + 180) % 360
                
                # No position adjustment needed - KiCad pin position is where pin meets body
                # The 'length' parameter tells KiCad how far to extend from that point
                
                pins.append({
                    'number': props.get('pinNumber', '1'),
                    'name': props.get('pinName', '~'),
                    'electrical_type': props.get('pinType', 'passive'),
                    'graphic_style': 'line',
                    'position': [px, py],
                    'angle': kicad_angle,
                    'length': pin_length,
                    'hide_name': not props.get('nameVisible', True),
                    'hide_number': not props.get('numberVisible', True)
                })
            
            elif obj_type == 'text':
                # Convert text position
                tx = (obj['x'] - center_x) / SCALE
                ty = -(obj['y'] - center_y) / SCALE
                
                texts.append({
                    'text': obj.get('text', ''),
                    'position': [tx, ty],
                    'angle': obj.get('rotation', 0)
                })
        
        # Create units structure
        units = [
            {
                'name': f"{symbol_name}_0_1",
                'shapes': rectangles + circles + polylines,
                'pins': []
            },
            {
                'name': f"{symbol_name}_1_1",
                'shapes': [],
                'pins': pins
            }
        ]
        
        # Generate using the symbol generator
        generate_request = SymbolGenerateRequest(
            canvas_data={'units': units},
            symbol_name=symbol_name,
            reference=reference,
            value=value
        )
        
        result = await generate_kicad_symbol(generate_request, db)
        
        return {
            "success": True,
            "kicad_format": {
                'symbol_name': symbol_name,
                'reference': reference,
                'value': value,
                'units': units
            },
            "symbol_content": result['symbol_content']
        }
        
    except Exception as e:
        logger.error(f"Error parsing canvas data: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to parse canvas data: {str(e)}"
        )


@router.post("/kicad-to-canvas")
async def kicad_symbol_to_canvas(
    symbol_content: str = Body(..., description="KiCad symbol file content"),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Parse a KiCad symbol file and convert to canvas format
    
    Args:
        symbol_content: The KiCad .kicad_sym file content as a string
        db: Database session
        
    Returns:
        Dict with canvas objects
    """
    try:
        import re
        
        # Parse KiCad symbol format
        logger.info(f"Parsing KiCad symbol, content length: {len(symbol_content)}")
        
        # Extract symbol name
        symbol_match = re.search(r'\(symbol\s+"([^"]+)"', symbol_content)
        symbol_name = symbol_match.group(1) if symbol_match else "Symbol"
        
        # Extract properties
        reference_match = re.search(r'\(property\s+"Reference"\s+"([^"]+)"', symbol_content)
        reference = reference_match.group(1) if reference_match else "U"
        
        value_match = re.search(r'\(property\s+"Value"\s+"([^"]+)"', symbol_content)
        value = value_match.group(1) if value_match else symbol_name
        
        # Parse symbol units (graphical elements and pins)
        units = []
        
        # Find all symbol units
        unit_pattern = r'\(symbol\s+"[^"]+_\d+_\d+"(.*?)(?=\(symbol|\)\s*$)'
        unit_matches = re.findall(unit_pattern, symbol_content, re.DOTALL)
        
        logger.info(f"Found {len(unit_matches)} symbol units")
        
        for unit_idx, unit_content in enumerate(unit_matches):
            unit_data = {
                'name': f"{symbol_name}_{unit_idx}",
                'shapes': [],
                'pins': []
            }
            
            # Parse rectangles
            rect_pattern = r'\(rectangle\s+\(start\s+([\-\d.]+)\s+([\-\d.]+)\)\s+\(end\s+([\-\d.]+)\s+([\-\d.]+)\)'
            for rect_match in re.finditer(rect_pattern, unit_content):
                x1, y1, x2, y2 = map(float, rect_match.groups())
                unit_data['shapes'].append({
                    'type': 'rectangle',
                    'start': [x1, y1],
                    'end': [x2, y2],
                    'stroke': {'width': 0.254, 'type': 'default'},
                    'fill': {'type': 'none'}
                })
            
            # Parse circles
            circle_pattern = r'\(circle\s+\(center\s+([\-\d.]+)\s+([\-\d.]+)\)\s+\(radius\s+([\-\d.]+)\)'
            for circle_match in re.finditer(circle_pattern, unit_content):
                cx, cy, radius = map(float, circle_match.groups())
                unit_data['shapes'].append({
                    'type': 'circle',
                    'center': [cx, cy],
                    'radius': radius,
                    'stroke': {'width': 0.254, 'type': 'default'},
                    'fill': {'type': 'none'}
                })
            
            # Parse polylines
            polyline_pattern = r'\(polyline\s*\n?\s*\(pts\s+(.+?)\)\s*\n?\s*\(stroke'
            for poly_match in re.finditer(polyline_pattern, unit_content, re.DOTALL):
                pts_str = poly_match.group(1)
                # Extract all (xy x y) pairs
                xy_pattern = r'\(xy\s+([\-\d.]+)\s+([\-\d.]+)\)'
                points = []
                for xy_match in re.finditer(xy_pattern, pts_str):
                    x, y = map(float, xy_match.groups())
                    points.append([x, y])
                if points:
                    unit_data['shapes'].append({
                        'type': 'polyline',
                        'points': points,
                        'stroke': {'width': 0.254, 'type': 'default'}
                    })
            
            # Parse arcs
            arc_pattern = r'\(arc\s+\(start\s+([\-\d.]+)\s+([\-\d.]+)\)\s+\(mid\s+([\-\d.]+)\s+([\-\d.]+)\)\s+\(end\s+([\-\d.]+)\s+([\-\d.]+)\)'
            for arc_match in re.finditer(arc_pattern, unit_content):
                start_x, start_y, mid_x, mid_y, end_x, end_y = map(float, arc_match.groups())
                # Convert arc to polyline approximation
                unit_data['shapes'].append({
                    'type': 'arc',
                    'start': [start_x, start_y],
                    'mid': [mid_x, mid_y],
                    'end': [end_x, end_y],
                    'stroke': {'width': 0.254, 'type': 'default'}
                })
            
            # Parse pins
            pin_pattern = r'\(pin\s+(\w+)\s+(\w+)\s+\(at\s+([\-\d.]+)\s+([\-\d.]+)\s*([\d.]*)\)\s+\(length\s+([\-\d.]+)\)'
            for pin_match in re.finditer(pin_pattern, unit_content):
                electrical_type, graphic_style, x, y, angle_str, length = pin_match.groups()
                angle = float(angle_str) if angle_str else 0
                
                # Extract pin name and number
                pin_section = unit_content[pin_match.end():pin_match.end()+500]  # Look ahead for name/number
                
                name_match = re.search(r'\(name\s+"([^"]+)"', pin_section)
                pin_name = name_match.group(1) if name_match else "~"
                
                number_match = re.search(r'\(number\s+"([^"]+)"', pin_section)
                pin_number = number_match.group(1) if number_match else "1"
                
                unit_data['pins'].append({
                    'number': pin_number,
                    'name': pin_name,
                    'electrical_type': electrical_type,
                    'graphic_style': graphic_style,
                    'position': [float(x), float(y)],
                    'angle': angle,
                    'length': float(length),
                    'hide_name': False,
                    'hide_number': False
                })
            
            units.append(unit_data)
        
        # If no units found, try parsing the main symbol body
        if not units:
            logger.info("No units found, parsing main symbol body")
            main_unit = {
                'name': f"{symbol_name}_0_1",
                'shapes': [],
                'pins': []
            }
            
            # Parse shapes from main body (similar patterns as above)
            rect_pattern = r'\(rectangle\s+\(start\s+([\-\d.]+)\s+([\-\d.]+)\)\s+\(end\s+([\-\d.]+)\s+([\-\d.]+)\)'
            for rect_match in re.finditer(rect_pattern, symbol_content):
                x1, y1, x2, y2 = map(float, rect_match.groups())
                main_unit['shapes'].append({
                    'type': 'rectangle',
                    'start': [x1, y1],
                    'end': [x2, y2],
                    'stroke': {'width': 0.254, 'type': 'default'},
                    'fill': {'type': 'none'}
                })
            
            units.append(main_unit)
        
        return {
            "success": True,
            "kicad_format": {
                'symbol_name': symbol_name,
                'reference': reference,
                'value': value,
                'units': units
            },
            "message": "Symbol parsed successfully"
        }
        
    except Exception as e:
        logger.error(f"Error parsing KiCad symbol: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to parse KiCad symbol: {str(e)}"
        )


class SaveSymbolRequest(BaseModel):
    """Request model for saving symbol to S3"""
    component_id: str
    project_id: str
    symbol_content: str
    symbol_name: str


@router.post("/save-to-s3")
async def save_symbol_to_s3(
    request: SaveSymbolRequest,
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Save symbol content to S3 and update component
    
    Args:
        request: Symbol save request with content and metadata
        db: Database session
        
    Returns:
        Dict with success status and S3 key
    """
    try:
        # Initialize S3 handler for the project
        s3_handler = S3FileHandler(project_id=request.project_id)
        
        # Generate unique symbol ID if not provided
        symbol_id = str(uuid.uuid4())
        
        # Save symbol file to S3
        file_name = f"{symbol_id}.kicad_sym"
        file_content = request.symbol_content.encode('utf-8')
        
        s3_key = await s3_handler.upload_file(
            file_name=file_name,
            file_content=file_content,
            file_type="symbols"
        )
        
        # Get existing component to merge properties
        component = await ComponentOps.get_by_id(db, request.component_id)
        if not component:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Component {request.component_id} not found"
            )
        
        # Merge S3 key with existing properties
        existing_properties = component.properties or {}
        updated_properties = {
            **existing_properties,
            "s3_key": s3_key,
            "symbol_id": symbol_id
        }
        
        # Extract just the symbol definition for database storage
        # This prevents double-wrapping when embedding in schematics
        symbol_data_for_db = request.symbol_content
        if '(kicad_symbol_lib' in symbol_data_for_db and '(symbol' in symbol_data_for_db:
            # Find the main symbol and extract it WITH all sub-units
            symbol_match = re.search(r'\(symbol\s+"[^"]+"[^\(]*\(', symbol_data_for_db)
            if symbol_match:
                start_idx = symbol_match.start()
                
                # Track parentheses properly to get the COMPLETE symbol including sub-units
                paren_count = 0
                i = start_idx
                in_quotes = False
                
                while i < len(symbol_data_for_db):
                    char = symbol_data_for_db[i]
                    
                    # Handle quotes to avoid counting parentheses inside strings
                    if char == '"' and (i == 0 or symbol_data_for_db[i-1] != '\\'):
                        in_quotes = not in_quotes
                    
                    if not in_quotes:
                        if char == '(':
                            paren_count += 1
                        elif char == ')':
                            paren_count -= 1
                            if paren_count == 0:
                                # Found the matching closing parenthesis for the main symbol
                                symbol_data_for_db = symbol_data_for_db[start_idx:i+1]
                                logger.info(f"Extracted complete symbol definition for database storage, length: {len(symbol_data_for_db)}")
                                break
                    i += 1
                
                if paren_count != 0:
                    logger.warning(f"Unbalanced parentheses when extracting symbol, using full content")
                    # Fall back to using the full content
                    pass
        
        # Update component with symbol data and merged properties
        component = await ComponentOps.update(
            db,
            request.component_id,
            symbol_data=symbol_data_for_db,
            properties=updated_properties
        )
        
        await db.commit()
        
        return {
            "success": True,
            "s3_key": s3_key,
            "symbol_id": symbol_id,
            "message": "Symbol saved successfully"
        }
        
    except Exception as e:
        logger.error(f"Error saving symbol to S3: {str(e)}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save symbol: {str(e)}"
        )
