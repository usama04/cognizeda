import logging
from typing import Optional, Dict, Any, List
import json
import tempfile
import os
import re

from kiutils.schematic import Schematic as KiSchematic
from services.kicad.base_service import BaseKiCadService
from db.models import Component

logger = logging.getLogger(__name__)

class SchematicService(BaseKiCadService):
    """
    Service for handling KiCad schematic file operations.
    """

    async def parse_schematic(self, file_content: bytes) -> Dict[str, Any]:
        """
        Parse a KiCad schematic file and extract relevant data
        """
        try:
            # Write content to temporary file
            with tempfile.NamedTemporaryFile(mode='wb', suffix='.kicad_sch', delete=False) as tmp:
                tmp.write(file_content)
                tmp_path = tmp.name
            
            # Parse with kiutils
            schematic = KiSchematic.from_file(tmp_path)
            
            # Extract schematic data
            data = {
                "version": getattr(schematic, 'version', None),
                "generator": getattr(schematic, 'generator', None),
                "uuid": getattr(schematic, 'uuid', None),
                "paper": None,
                "title_block": None,
                "symbols": [],
                "wires": [],
                "junctions": [],
                "labels": [],
                "global_labels": [],
                "hierarchical_labels": [],
                "sheets": []
            }
            
            # Extract paper/page settings
            if hasattr(schematic, 'paper') and schematic.paper:
                paper = schematic.paper
                if hasattr(paper, '__dict__'):
                    # Convert object to dict
                    data["paper"] = {
                        "size": getattr(paper, 'size', 'A4'),
                        "width": getattr(paper, 'width', None),
                        "height": getattr(paper, 'height', None),
                        "portrait": getattr(paper, 'portrait', False) if hasattr(paper, 'portrait') else False
                    }
                elif isinstance(paper, str):
                    data["paper"] = {"size": paper}
                else:
                    data["paper"] = str(paper)  # Fallback to string representation
            
            # Extract title block if it exists
            if hasattr(schematic, 'titleBlock') and schematic.titleBlock:
                tb = schematic.titleBlock
                data["title_block"] = {
                    "title": getattr(tb, 'title', None),
                    "date": getattr(tb, 'date', None),
                    "rev": getattr(tb, 'revision', None),  # Some versions use 'revision' instead of 'rev'
                    "company": getattr(tb, 'company', None),
                    "comment": {}
                }
                
                # Handle comments which might be structured differently
                if hasattr(tb, 'comment'):
                    if isinstance(tb.comment, dict):
                        data["title_block"]["comment"] = tb.comment
                    elif hasattr(tb, 'comment1'):
                        # Some versions have comment1, comment2, etc.
                        for i in range(1, 10):
                            comment_attr = f'comment{i}'
                            if hasattr(tb, comment_attr):
                                data["title_block"]["comment"][f'comment{i}'] = getattr(tb, comment_attr)
            
            # Extract symbols
            if hasattr(schematic, 'schematicSymbols'):
                for symbol in schematic.schematicSymbols:
                    symbol_data = {
                        "uuid": getattr(symbol, 'uuid', None),
                        "lib_id": getattr(symbol, 'libId', None),
                        "position": None,
                        "unit": getattr(symbol, 'unit', 1),
                        "in_bom": getattr(symbol, 'inBom', True),
                        "on_board": getattr(symbol, 'onBoard', True),
                        "reference": "",
                        "value": "",
                        "footprint": ""
                    }
                    
                    # Extract position
                    if hasattr(symbol, 'position') and symbol.position:
                        symbol_data["position"] = {
                            "x": getattr(symbol.position, 'X', 0),
                            "y": getattr(symbol.position, 'Y', 0)
                        }
                    
                    # Extract properties
                    if hasattr(symbol, 'properties'):
                        for prop in symbol.properties:
                            if hasattr(prop, 'key') and hasattr(prop, 'value'):
                                if prop.key == "Reference":
                                    symbol_data["reference"] = prop.value
                                elif prop.key == "Value":
                                    symbol_data["value"] = prop.value
                                elif prop.key == "Footprint":
                                    symbol_data["footprint"] = prop.value
                    
                    data["symbols"].append(symbol_data)
            
            # Extract wires
            if hasattr(schematic, 'wires'):
                for wire in schematic.wires:
                    wire_data = {
                        "start": {"x": 0, "y": 0},
                        "end": {"x": 0, "y": 0}
                    }
                    
                    if hasattr(wire, 'startPosition') and wire.startPosition:
                        wire_data["start"]["x"] = getattr(wire.startPosition, 'X', 0)
                        wire_data["start"]["y"] = getattr(wire.startPosition, 'Y', 0)
                    
                    if hasattr(wire, 'endPosition') and wire.endPosition:
                        wire_data["end"]["x"] = getattr(wire.endPosition, 'X', 0)
                        wire_data["end"]["y"] = getattr(wire.endPosition, 'Y', 0)
                    
                    data["wires"].append(wire_data)
            
            # Extract junctions
            if hasattr(schematic, 'junctions'):
                for junction in schematic.junctions:
                    junction_data = {
                        "position": {"x": 0, "y": 0},
                        "diameter": getattr(junction, 'diameter', 0)
                    }
                    
                    if hasattr(junction, 'position') and junction.position:
                        junction_data["position"]["x"] = getattr(junction.position, 'X', 0)
                        junction_data["position"]["y"] = getattr(junction.position, 'Y', 0)
                    
                    data["junctions"].append(junction_data)
            
            # Extract labels
            if hasattr(schematic, 'labels'):
                for label in schematic.labels:
                    label_data = {
                        "text": getattr(label, 'text', ""),
                        "position": {"x": 0, "y": 0}
                    }
                    
                    if hasattr(label, 'position') and label.position:
                        label_data["position"]["x"] = getattr(label.position, 'X', 0)
                        label_data["position"]["y"] = getattr(label.position, 'Y', 0)
                    
                    data["labels"].append(label_data)
            
            # Extract hierarchical sheets
            if hasattr(schematic, 'sheets'):
                for sheet in schematic.sheets:
                    sheet_data = {
                        "uuid": getattr(sheet, 'uuid', None),
                        "name": "",
                        "file": "",
                        "position": {"x": 0, "y": 0},
                        "size": {"width": 0, "height": 0}
                    }
                    
                    if hasattr(sheet, 'sheetname') and sheet.sheetname:
                        sheet_data["name"] = getattr(sheet.sheetname, 'value', "")
                    
                    if hasattr(sheet, 'sheetfile') and sheet.sheetfile:
                        sheet_data["file"] = getattr(sheet.sheetfile, 'value', "")
                    
                    if hasattr(sheet, 'position') and sheet.position:
                        sheet_data["position"]["x"] = getattr(sheet.position, 'X', 0)
                        sheet_data["position"]["y"] = getattr(sheet.position, 'Y', 0)
                    
                    if hasattr(sheet, 'size') and sheet.size:
                        sheet_data["size"]["width"] = getattr(sheet.size, 'X', 0)
                        sheet_data["size"]["height"] = getattr(sheet.size, 'Y', 0)
                    
                    data["sheets"].append(sheet_data)
            
            return data
            
        except Exception as e:
            logger.error(f"Error parsing schematic: {e}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                os.unlink(tmp_path)

    async def create_schematic(self, schematic_data: Dict[str, Any]) -> bytes:
        """
        Create a KiCad schematic file from data
        """
        try:
            # Create new schematic
            schematic = KiSchematic.create_new()
            
            # Set basic properties
            if "paper" in schematic_data:
                schematic.paper = schematic_data["paper"]
            
            # Add symbols, wires, etc. based on schematic_data
            # This would be implemented based on the specific requirements
            
            # Write to temporary file
            with tempfile.NamedTemporaryFile(mode='w', suffix='.kicad_sch', delete=False) as tmp:
                tmp_path = tmp.name
            
            schematic.to_file(tmp_path)
            
            # Debug: Check what kiutils wrote
            with open(tmp_path, 'r') as f:
                raw_content = f.read()
                logger.info(f"Raw kiutils output length: {len(raw_content)}")
                has_symbol_instances = bool(re.search(r'\(symbol\s*\(lib_id', raw_content))
                logger.info(f"Has symbol instances: {has_symbol_instances}")
                logger.info(f"Symbol count in file: {len(schematic.schematicSymbols) if hasattr(schematic, 'schematicSymbols') else 0}")
            
            # Read and fix the file content
            with open(tmp_path, 'r') as f:
                lines = f.readlines()
            
            # Remove empty lib_symbols section
            filtered_lines = []
            for line in lines:
                if line.strip() == '(lib_symbols)':
                    continue  # Skip this line
                filtered_lines.append(line)
            
            # Write the fixed content back
            with open(tmp_path, 'w') as f:
                f.writelines(filtered_lines)
            
            # Read file content as bytes
            with open(tmp_path, 'rb') as f:
                content = f.read()
            
            # Debug: Check if symbols are in the file
            with open(tmp_path, 'r') as f:
                text_content = f.read()
                if 'symbol' in text_content:
                    logger.info("✓ Symbols found in generated file")
                    # Count symbol occurrences
                    symbol_count = text_content.count('(symbol ')
                    lib_symbol_count = text_content.count('(lib_symbols')
                    logger.info(f"  Found {symbol_count} symbol instances")
                    logger.info(f"  Found {lib_symbol_count} lib_symbols sections")
                else:
                    logger.warning("✗ No symbols found in generated file!")
                    logger.info(f"  File preview: {text_content[:500]}...")
            
            # Debug: Check if symbols are in the file
            with open(tmp_path, 'r') as f:
                text_content = f.read()
                if 'symbol' in text_content:
                    logger.info("✓ Symbols found in generated file")
                    # Count symbol occurrences
                    symbol_count = text_content.count('(symbol')
                    logger.info(f"  Found {symbol_count} symbol definitions")
                else:
                    logger.warning("✗ No symbols found in generated file!")
                    logger.info(f"  File preview: {text_content[:200]}...")
            
            return content
            
        except Exception as e:
            logger.error(f"Error creating schematic: {e}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                os.unlink(tmp_path)

    async def create_schematic_from_canvas(
        self, 
        canvas_data: Dict[str, Any], 
        page_size: str = "A4", 
        orientation: str = "landscape",
        db_session = None  # Add database session parameter
    ) -> bytes:
        """
        Create a KiCad schematic file from canvas data
        """
        try:
            import uuid
            
            # Create new schematic
            schematic = KiSchematic.create_new()
            
            # Basic schematic setup
            try:
                # Set UUID if supported
                schematic.uuid = str(uuid.uuid4())
            except:
                pass
            
            # Don't modify paper attribute - it's already set correctly by create_new()
            # The paper attribute is an object that knows how to serialize itself
            logger.info(f"Using default paper settings (will be {page_size} {orientation})")
            
            # Note: In a real implementation, you would parse the existing paper object
            # and modify its attributes, but for now we'll use the default
            
            # Don't modify titleBlock - it's already set correctly by create_new()
            # Just like paper, the titleBlock knows how to serialize itself
            logger.info("Using default titleBlock settings")
            
            # Ensure we have the symbol collections
            if not hasattr(schematic, 'schematicSymbols'):
                schematic.schematicSymbols = []
            
            # Convert canvas objects to KiCad format
            if "objects" in canvas_data:
                # Log what we're processing
                logger.info(f"Processing {len(canvas_data['objects'])} canvas objects")
                
                # Process components first
                components = [obj for obj in canvas_data["objects"] if obj.get("type") == "component"]
                logger.info(f"Found {len(components)} components")
                logger.info("Component positions in canvas:")
                for comp in components:
                    logger.info(f"  {comp.get('reference', 'unknown')}: canvas({comp.get('x', 0)}, {comp.get('y', 0)}) -> KiCad({comp.get('x', 0) * 0.254:.2f}, {comp.get('y', 0) * 0.254:.2f})mm")
                
                for comp in components:
                    await self._add_component_to_schematic(schematic, comp, db_session)
                
                # Build a map of component positions to their canvas objects
                component_map = {}
                for obj in canvas_data.get('objects', []):
                    if obj.get('type') == 'component':
                        x = float(obj.get('x', 0)) * 0.254  # Convert to mm
                        y = float(obj.get('y', 0)) * 0.254
                        key = (round(x, 2), round(y, 2))
                        component_map[key] = obj
                        logger.info(f"Canvas component {obj.get('reference', 'unknown')} at canvas ({obj.get('x', 0)}, {obj.get('y', 0)}) -> KiCad ({x:.2f}, {y:.2f})")
                
                # Calculate all pin positions after components are added
                pin_positions = []
                if hasattr(schematic, 'schematicSymbols'):
                    for symbol in schematic.schematicSymbols:
                        if hasattr(symbol, 'position'):
                            x = symbol.position.X
                            y = symbol.position.Y
                            
                            # Get the canvas component object
                            key = (round(x, 2), round(y, 2))
                            canvas_component = component_map.get(key)
                            
                            if not canvas_component:
                                logger.warning(f"No canvas component found for symbol at ({x}, {y})")
                                continue
                            
                            rotation = float(canvas_component.get('rotation', 0))
                            component_id = canvas_component.get('componentId')
                            value = canvas_component.get('value', '')
                            reference = canvas_component.get('reference', '')
                            
                            # Check if this is a custom symbol by looking for symbol_data in the component
                            is_custom_symbol = False
                            symbol_center_offset_x = 0
                            symbol_center_offset_y = 0
                            
                            if hasattr(symbol, '_symbol_data') and symbol._symbol_data:
                                # This is a custom symbol - we need to calculate pin positions differently
                                is_custom_symbol = True
                                try:
                                    # Parse the symbol to get bounds and pins
                                    symbol_data = symbol._symbol_data
                                    
                                    # Simple bounds extraction for centering calculation
                                    # Look for pin positions to determine bounds
                                    # More flexible regex to handle various pin formats
                                    pin_matches = re.findall(r'\(pin[^\(]*\(at\s+([-\d.]+)\s+([-\d.]+)\s+(\d+)\)[^\(]*\(length\s+([-\d.]+)\)', symbol_data, re.DOTALL)
                                    
                                    if pin_matches:
                                        # Calculate bounds from pins
                                        min_x = float('inf')
                                        max_x = float('-inf')
                                        min_y = float('inf')
                                        max_y = float('-inf')
                                        
                                        custom_pins = []
                                        for match in pin_matches:
                                            pin_x = float(match[0])
                                            pin_y = float(match[1])
                                            pin_angle = float(match[2])
                                            pin_length = float(match[3])
                                            
                                            # Calculate pin endpoint based on angle
                                            end_x = pin_x
                                            end_y = pin_y
                                            if pin_angle == 0:  # Right
                                                end_x = pin_x + pin_length
                                            elif pin_angle == 90:  # Up
                                                end_y = pin_y - pin_length
                                            elif pin_angle == 180:  # Left
                                                end_x = pin_x - pin_length
                                            elif pin_angle == 270:  # Down
                                                end_y = pin_y + pin_length
                                            
                                            # Update bounds
                                            min_x = min(min_x, pin_x, end_x)
                                            max_x = max(max_x, pin_x, end_x)
                                            min_y = min(min_y, pin_y, end_y)
                                            max_y = max(max_y, pin_y, end_y)
                                            
                                            # Store pin endpoint position (where wire connects)
                                            custom_pins.append((end_x, end_y, pin_angle))
                                        
                                        # Also check for shapes to include in bounds
                                        rect_matches = re.findall(r'\(rectangle\s*\(start\s+([-\d.]+)\s+([-\d.]+)\)\s*\(end\s+([-\d.]+)\s+([-\d.]+)\)', symbol_data)
                                        for match in rect_matches:
                                            min_x = min(min_x, float(match[0]), float(match[2]))
                                            max_x = max(max_x, float(match[0]), float(match[2]))
                                            min_y = min(min_y, float(match[1]), float(match[3]))
                                            max_y = max(max_y, float(match[1]), float(match[3]))
                                        
                                        # Calculate center offset (same as frontend)
                                        center_x = (min_x + max_x) / 2
                                        center_y = (min_y + max_y) / 2
                                        symbol_center_offset_x = center_x
                                        symbol_center_offset_y = center_y
                                        
                                        # Apply rotation transformation to pins
                                        radians = (rotation * 3.14159) / 180
                                        import math
                                        
                                        # KiCad to pixel conversion - frontend uses KICAD_TO_PIXEL = 4
                                        # Backend uses pixel_to_mm = 0.254
                                        # So 1 KiCad unit = 4 pixels = 4 * 0.254 mm = 1.016 mm
                                        kicad_to_mm = 1.016
                                        
                                        for pin_end_x, pin_end_y, pin_angle in custom_pins:
                                            # Convert from KiCad units to mm
                                            pin_end_x_mm = pin_end_x * kicad_to_mm
                                            pin_end_y_mm = pin_end_y * kicad_to_mm
                                            center_x_mm = center_x * kicad_to_mm
                                            center_y_mm = center_y * kicad_to_mm
                                            
                                            # Pin position relative to center
                                            # Note: KiCad Y-axis is inverted compared to canvas
                                            rel_x = pin_end_x_mm - center_x_mm
                                            rel_y = -(pin_end_y_mm - center_y_mm)  # Invert Y
                                            
                                            # Apply rotation
                                            rot_x = rel_x * math.cos(radians) - rel_y * math.sin(radians)
                                            rot_y = rel_x * math.sin(radians) + rel_y * math.cos(radians)
                                            
                                            # Final position
                                            final_x = x + rot_x
                                            final_y = y + rot_y
                                            
                                            pin_positions.append((final_x, final_y))
                                            logger.info(f"  Custom symbol {reference} pin at ({final_x:.2f}, {final_y:.2f})")
                                    
                                except Exception as e:
                                    logger.warning(f"Failed to parse custom symbol data: {e}")
                                    is_custom_symbol = False
                            
                            # If not a custom symbol or parsing failed, skip pin calculation
                            if not is_custom_symbol:
                                logger.warning(f"No symbol data available for {reference}, skipping pin calculation")
                            
                            logger.info(f"Calculated pins for {reference} at ({x:.2f}, {y:.2f}) rotation: {rotation}°")
                
                # Calculate net label positions for wire snapping
                net_label_positions = []
                for obj in canvas_data.get('objects', []):
                    if obj.get('type') == 'net_label':
                        label_x = float(obj.get('x', 0)) * 0.254  # Convert to mm
                        label_y = float(obj.get('y', 0)) * 0.254
                        net_label_positions.append((label_x, label_y, obj.get('text', '')))
                        logger.info(f"Net label '{obj.get('text', '')}' at ({label_x:.2f}, {label_y:.2f})")
                
                # Store pin and label positions in schematic for wire processing
                schematic._pin_positions = pin_positions
                schematic._net_label_positions = net_label_positions
                
                # Process wires with pre-calculated pin positions
                wires = [obj for obj in canvas_data["objects"] if obj.get("type") == "wire"]
                logger.info(f"Found {len(wires)} wires")
                logger.info("Wire details in canvas:")
                for i, wire in enumerate(wires):
                    points = wire.get("points", [])
                    if len(points) >= 2:
                        logger.info(f"  Wire {i} ({len(points)} points):")
                        for j, pt in enumerate(points):
                            logger.info(f"    Point {j}: ({pt.get('x', 0)}, {pt.get('y', 0)})")
                
                # Collect all wire segments for junction detection
                all_wire_segments = []
                for wire in wires:
                    self._add_wire_to_schematic(schematic, wire)
                
                # Post-process to detect and add junctions where wires meet
                if hasattr(schematic, '_wire_data'):
                    self._detect_and_add_junctions(schematic)
                
                # Process junctions
                junctions = [obj for obj in canvas_data["objects"] if obj.get("type") == "junction"]
                logger.info(f"Found {len(junctions)} junctions")
                for junction in junctions:
                    self._add_junction_to_schematic(schematic, junction)
                
                # Process text/labels
                texts = [obj for obj in canvas_data["objects"] if obj.get("type") == "text"]
                logger.info(f"Found {len(texts)} text labels")
                for text in texts:
                    self._add_text_to_schematic(schematic, text)
                
                # Process net labels
                net_labels = [obj for obj in canvas_data["objects"] if obj.get("type") == "net_label"]
                logger.info(f"Found {len(net_labels)} net labels")
                for label in net_labels:
                    self._add_net_label_to_schematic(schematic, label)
            
            # Write to temporary file
            with tempfile.NamedTemporaryFile(mode='w', suffix='.kicad_sch', delete=False) as tmp:
                tmp_path = tmp.name
            
            schematic.to_file(tmp_path)
            
            # Read the generated file
            with open(tmp_path, 'r', encoding='utf-8') as f:
                file_content = f.read()
            
            # Fix kiutils lib_symbols issues generically
            file_content = self._fix_kiutils_lib_symbols(file_content)
            
            # Debug: Log file content before fix
            logger.info(f"File content length before fix: {len(file_content)} chars")
            logger.info(f"Contains symbols: {'(symbol' in file_content}")
            logger.info(f"Contains wires: {'(wire' in file_content}")
            logger.info(f"Contains labels: {'(label' in file_content}")
            
            # Debug: Check if lib_symbols was properly added
            if not '(lib_symbols' in file_content:
                logger.warning("No lib_symbols section found after initial generation")
            
            # Debug: Log file content after fix
            logger.info(f"File content length after fix: {len(file_content)} chars")
            
            # Check if symbol instances were properly generated
            if hasattr(schematic, 'schematicSymbols') and len(schematic.schematicSymbols) > 0:
                if not re.search(r'\(symbol\s*\(lib_id', file_content):
                    logger.error("WARNING: kiutils failed to generate symbol instances!")
                    logger.error(f"Expected {len(schematic.schematicSymbols)} symbols but none found in output")
                else:
                    symbol_count = len(re.findall(r'\(symbol\s*\(lib_id', file_content))
                    logger.info(f"Found {symbol_count} symbol instances in generated file")
            
            # Write fixed content back
            with open(tmp_path, 'w', encoding='utf-8') as f:
                f.write(file_content)
            
            # Read back to add rotation angles
            with open(tmp_path, 'r', encoding='utf-8') as f:
                file_content = f.read()
            
            # Fix missing angle in symbol positions
            # KiCad expects (at x y angle) but kiutils outputs (at x y)
            # Add angle based on component rotation data
            
            # Build a map of component positions to rotations
            rotation_map = {}
            if "objects" in canvas_data:
                for obj in canvas_data["objects"]:
                    if obj.get("type") == "component":
                        x = float(obj.get("x", 0)) * 0.254  # Convert to mm
                        y = float(obj.get("y", 0)) * 0.254
                        rotation = float(obj.get("rotation", 0))
                        # Store with reference as additional key
                        ref = obj.get("reference", "")
                        # Round to avoid floating point issues
                        key = (round(x, 2), round(y, 2))
                        rotation_map[key] = rotation
                        logger.info(f"Rotation map: {ref} at {key} -> {rotation}°")
            
            # Store rotation map in schematic for component and pin calculations
            schematic._rotation_map = rotation_map
            
            # Process the file line by line
            lines = file_content.split('\n')
            for i, line in enumerate(lines):
                # Look for symbol lines with (at x y) pattern
                if '(symbol' in line and '(at ' in line:
                    # Extract current position
                    at_match = re.search(r'\(at\s+([\d.-]+)\s+([\d.-]+)\)', line)
                    if at_match:
                        x_str, y_str = at_match.groups()
                        x, y = float(x_str), float(y_str)
                        
                        # Check if this already has an angle (3 numbers)
                        at_with_angle = re.search(r'\(at\s+[\d.-]+\s+[\d.-]+\s+[\d.-]+', line)
                        if not at_with_angle:
                            # Look up rotation
                            key = (round(x, 2), round(y, 2))
                            rotation = rotation_map.get(key, 0)
                            
                            # Replace (at x y) with (at x y angle)
                            old_at = f'(at {x_str} {y_str})'
                            new_at = f'(at {x_str} {y_str} {rotation})'
                            lines[i] = line.replace(old_at, new_at)
                            logger.info(f"Added rotation {rotation} to symbol at ({x_str}, {y_str})")
            
            file_content = '\n'.join(lines)
            
            # Save wire and label data for proper insertion
            wire_data_exists = hasattr(schematic, '_wire_data') and schematic._wire_data
            label_data_exists = hasattr(schematic, '_label_data') and schematic._label_data
            
            if wire_data_exists:
                logger.info(f"Wire data present: {len(schematic._wire_data)} wires")
            
            if label_data_exists:
                logger.info(f"Label data present: {len(schematic._label_data)} labels")
            
            # For now, log warning if we have wires/labels but can't insert them reliably
            if wire_data_exists or label_data_exists:
                logger.warning("Wire and label insertion temporarily disabled to prevent file corruption")
                # TODO: Implement proper wire/label insertion using kiutils API instead of string manipulation
            # Write fixed content back
            with open(tmp_path, 'w', encoding='utf-8') as f:
                f.write(file_content)
            
            # Read file content as bytes
            with open(tmp_path, 'rb') as f:
                content = f.read()
            
            # Verify we can save it even with no objects
            logger.info(f"Successfully created schematic from canvas with {len(canvas_data.get('objects', []))} objects")
            logger.info(f"Generated KiCad file size: {len(content)} bytes")
            
            return content
            
        except Exception as e:
            logger.error(f"Error creating schematic from canvas: {e}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                try:
                    os.unlink(tmp_path)
                except:
                    pass

    async def _add_component_to_schematic(self, schematic: KiSchematic, component: Dict[str, Any], db_session):
        """
        Add a component from canvas to KiCad schematic
        """
        try:
            from kiutils.items.schitems import SchematicSymbol
            from kiutils.items.common import Position
            import uuid
            
            # Create symbol
            symbol = SchematicSymbol()
            
            # Set UUID
            symbol.uuid = str(uuid.uuid4())
            
            # Set library ID based on component data
            if component.get("componentData"):
                comp_data = component["componentData"]
                lib_name = comp_data.get("library_name", "Unknown")
                symbol_name = comp_data.get("symbol_name", comp_data.get("name", "Unknown"))
                symbol.libId = f"{lib_name}:{symbol_name}"
            else:
                # Must have component data
                logger.error(f"Component {component.get('reference', 'unknown')} has no componentData")
                symbol.libId = "Unknown:Unknown"
            
            # Set position with rotation
            # KiCad expects (at x y angle) format, angle is required
            pixel_to_mm = 0.254
            x_pos = float(component.get("x", 0)) * pixel_to_mm
            y_pos = float(component.get("y", 0)) * pixel_to_mm
            rotation = float(component.get("rotation", 0))
            
            logger.info(f"Adding {component.get('reference', 'unknown')} to schematic at ({x_pos:.2f}, {y_pos:.2f}) with rotation {rotation}°")
            
            # Create position with all three values
            symbol.position = Position(X=x_pos, Y=y_pos)
            
            # IMPORTANT: Set the angle/orientation on the symbol itself, not the position
            # This is what KiCad expects for symbol orientation
            if hasattr(symbol, 'angle'):
                symbol.angle = rotation
            elif hasattr(symbol, 'orientation'):
                symbol.orientation = rotation
            else:
                # Try to force the angle into the position string representation
                # This is a workaround if kiutils doesn't properly support angles
                logger.warning(f"Symbol class doesn't have angle/orientation attribute")
            
            logger.info(f"Component {component.get('reference', 'unknown')} at ({x_pos:.2f}, {y_pos:.2f}) rotation: {rotation}°")
            
            # Set basic flags
            symbol.unit = 1
            symbol.inBom = True
            symbol.onBoard = True
            
            # Initialize properties list
            symbol.properties = []
            
            # Add properties
            from kiutils.items.schitems import Property
            
            # Reference property
            ref_prop = Property()
            ref_prop.key = "Reference"
            ref_prop.value = component.get("reference", "U?")
            ref_prop.position = Position(
                X=float(component.get("x", 0)) * pixel_to_mm,
                Y=float(component.get("y", 0)) * pixel_to_mm - 2.54,  # 2.54mm offset
                angle=0
            )
            symbol.properties.append(ref_prop)
            
            # Value property
            val_prop = Property()
            val_prop.key = "Value"
            # For power symbols, use the value as-is (e.g., "5V", "GND")
            # For components, use the actual value
            val_prop.value = component.get("value", "")
            val_prop.position = Position(
                X=float(component.get("x", 0)) * pixel_to_mm,
                Y=float(component.get("y", 0)) * pixel_to_mm + 2.54,  # 2.54mm offset
                angle=0
            )
            symbol.properties.append(val_prop)
            
            # Footprint property (required even if empty)
            fp_prop = Property()
            fp_prop.key = "Footprint"
            fp_prop.value = ""
            fp_prop.position = Position(
                X=float(component.get("x", 0)) * pixel_to_mm,
                Y=float(component.get("y", 0)) * pixel_to_mm + 5.08,  # 5.08mm offset
                angle=0
            )
            # Skip effects for now - they're causing serialization issues
            symbol.properties.append(fp_prop)
            
            # Datasheet property (required even if empty)
            ds_prop = Property()
            ds_prop.key = "Datasheet"
            ds_prop.value = ""
            ds_prop.position = Position(
                X=float(component.get("x", 0)) * pixel_to_mm,
                Y=float(component.get("y", 0)) * pixel_to_mm + 7.62,  # 7.62mm offset
                angle=0
            )
            # Skip effects for now
            symbol.properties.append(ds_prop)
            
            # Add symbol to schematic
            if not hasattr(schematic, 'schematicSymbols'):
                schematic.schematicSymbols = []
            schematic.schematicSymbols.append(symbol)
            
            # Store component ID for later symbol lookup
            component_id = component.get("componentId")
            if component_id:
                symbol._component_id = component_id
            else:
                logger.warning(f"No componentId for component {component.get('reference', 'unknown')}")
            
            # Symbol definitions will be handled by kiutils
            
            logger.info(f"Added component {component.get('reference', 'unknown')} at ({component.get('x', 0)}, {component.get('y', 0)})")
            logger.info(f"Total symbols in schematic: {len(schematic.schematicSymbols)}")
            
            # Debug: Print the symbol object
            logger.info(f"Symbol object: {symbol}")
            logger.info(f"Symbol has position: {hasattr(symbol, 'position')}")
            logger.info(f"Symbol has properties: {hasattr(symbol, 'properties')} - count: {len(symbol.properties) if hasattr(symbol, 'properties') else 0}")
            
        except Exception as e:
            logger.error(f"Error adding component to schematic: {e}")
            import traceback
            logger.error(f"Component traceback: {traceback.format_exc()}")
            # Don't fail the whole operation for one component



    def _add_wire_to_schematic(self, schematic: KiSchematic, wire: Dict[str, Any]):
        """
        Add a wire from canvas to KiCad schematic
        """
        try:
            # Wires in KiCad schematic format need to be added as raw data
            # since kiutils doesn't have a proper Wire class
            points = wire.get("points", [])
            if len(points) < 2:
                logger.warning(f"Wire has less than 2 points, skipping")
                return
            
            # Convert pixel to mm (1 pixel = 0.254mm in KiCad 100mil grid)
            pixel_to_mm = 0.254
            
            # Initialize wires list if needed
            if not hasattr(schematic, 'wires'):
                schematic.wires = []
            
            # Use pre-calculated pin and label positions from schematic
            pin_positions = getattr(schematic, '_pin_positions', [])
            net_label_positions = getattr(schematic, '_net_label_positions', [])
            logger.info(f"Using {len(pin_positions)} pre-calculated pin positions for wire snapping")
            logger.info(f"Using {len(net_label_positions)} net label positions for wire snapping")
            
            # Helper function to snap point to nearest pin or net label
            def snap_to_pin(x, y, threshold=10.0):  # Increased threshold for debugging
                best_pin = None
                best_dist = float('inf')
                is_net_label = False
                
                # Log what we're trying to snap
                logger.info(f"    Trying to snap point ({x:.2f}, {y:.2f})")
                
                # Check component pins
                for i, (px, py) in enumerate(pin_positions):
                    dist = ((x - px)**2 + (y - py)**2)**0.5
                    if dist < 20:  # Log all nearby pins
                        logger.info(f"      Pin {i} at ({px:.2f}, {py:.2f}) - distance: {dist:.2f}mm")
                    if dist < threshold and dist < best_dist:
                        best_pin = (px, py)
                        best_dist = dist
                        is_net_label = False
                
                # Check net labels (they act as connection points)
                for (lx, ly, label_text) in net_label_positions:
                    dist = ((x - lx)**2 + (y - ly)**2)**0.5
                    if dist < 20:  # Log all nearby labels
                        logger.info(f"      Label '{label_text}' at ({lx:.2f}, {ly:.2f}) - distance: {dist:.2f}mm")
                    if dist < threshold and dist < best_dist:
                        best_pin = (lx, ly)
                        best_dist = dist
                        is_net_label = True
                
                if best_pin:
                    target_type = "net label" if is_net_label else "pin"
                    logger.info(f"    ✓ Snapped to {target_type} at ({best_pin[0]:.4f}, {best_pin[1]:.4f}) - distance: {best_dist:.4f}mm")
                    return best_pin[0], best_pin[1]
                else:
                    logger.info(f"    ✗ No connection point within {threshold}mm")
                    return x, y
            
            # Helper function to convert diagonal segments to orthogonal (right-angle) segments
            def make_orthogonal_path(start_point, end_point, prefer_horizontal_first=True):
                """
                Convert a diagonal path into orthogonal (horizontal + vertical) segments.
                Returns a list of points including start, corner(s), and end.
                """
                x1, y1 = start_point['X'], start_point['Y']
                x2, y2 = end_point['X'], end_point['Y']
                
                # If already horizontal or vertical, return as-is
                if abs(x2 - x1) < 0.01:  # Vertical
                    return [start_point, end_point]
                elif abs(y2 - y1) < 0.01:  # Horizontal
                    return [start_point, end_point]
                
                # Create orthogonal path
                if prefer_horizontal_first:
                    # Go horizontal first, then vertical
                    corner = {'X': x2, 'Y': y1}
                else:
                    # Go vertical first, then horizontal
                    corner = {'X': x1, 'Y': y2}
                
                return [start_point, corner, end_point]
            
            # Process all points in the wire
            logger.info(f"Processing wire with {len(points)} points")
            
            # Convert all points to mm and apply snapping
            wire_points = []
            for i, point in enumerate(points):
                x = float(point['x']) * pixel_to_mm
                y = float(point['y']) * pixel_to_mm
                
                logger.info(f"  Point {i}: Canvas pixels ({point['x']}, {point['y']}) -> mm ({x:.2f}, {y:.2f})")
                
                # Only snap endpoints (first and last points) to pins
                # Preserve intermediate points as-is to maintain wire routing
                if i == 0 or i == len(points) - 1:
                    orig_x, orig_y = x, y
                    x, y = snap_to_pin(x, y)
                    if (orig_x, orig_y) != (x, y):
                        logger.info(f"    Endpoint snapped from ({orig_x:.2f}, {orig_y:.2f}) to ({x:.2f}, {y:.2f})")
                
                # Add all points to preserve the original wire path
                new_point = {'X': x, 'Y': y}
                wire_points.append(new_point)
            
            # Add wire segments to schematic data
            if len(wire_points) >= 2:
                # Add to temporary wire list for post-processing
                if not hasattr(schematic, '_wire_data'):
                    schematic._wire_data = []
                
                # Store the complete wire with all its points
                # This preserves the original routing
                wire_segment = {
                    'points': wire_points
                }
                schematic._wire_data.append(wire_segment)
                logger.info(f"  Created wire with {len(wire_points)} points preserving original routing")
                
                logger.info(f"Wire processing complete with {len(schematic._wire_data)} wires in _wire_data")
            else:
                logger.warning(f"Wire has less than 2 unique points after removing duplicates, skipping")
                return
            
        except Exception as e:
            logger.error(f"Error adding wire to schematic: {e}")
            import traceback
            logger.error(f"Wire traceback: {traceback.format_exc()}")

    def _detect_and_add_junctions(self, schematic: KiSchematic):
        """
        Detect junction points where 3 or more wire segments meet
        """
        try:
            if not hasattr(schematic, '_wire_data') or not schematic._wire_data:
                return
            
            # Count connections at each point
            point_connections = {}
            
            for wire in schematic._wire_data:
                for point in wire['points']:
                    key = (round(point['X'], 2), round(point['Y'], 2))
                    if key not in point_connections:
                        point_connections[key] = 0
                    point_connections[key] += 1
            
            # Find points with 3+ connections (junctions)
            junction_points = []
            for point, count in point_connections.items():
                # A point appears twice for each wire segment (as start and end)
                # So 3+ wire segments meeting means 6+ connections
                if count >= 6:
                    junction_points.append(point)
                    logger.info(f"Detected junction at ({point[0]:.2f}, {point[1]:.2f}) with {count//2} wire segments")
            
            # Add junctions to schematic if not already present
            if junction_points and not hasattr(schematic, 'junctions'):
                schematic.junctions = []
            
            # Note: Junctions are typically added explicitly by the user,
            # so we just log the detection here
            
        except Exception as e:
            logger.error(f"Error detecting junctions: {e}")

    def _add_junction_to_schematic(self, schematic: KiSchematic, junction: Dict[str, Any]):
        """
        Add a junction from canvas to KiCad schematic
        """
        try:
            from kiutils.items.schitems import Junction
            from kiutils.items.common import Position
            import uuid
            
            junc = Junction()
            junc.uuid = str(uuid.uuid4())
            
            # Set position
            junc.position = Position(
                X=float(junction.get('x', 0)),
                Y=float(junction.get('y', 0))
            )
            
            # Set diameter (default KiCad junction size)
            junc.diameter = 1.016  # Standard KiCad junction size in mm
            
            # Add junction to schematic
            if not hasattr(schematic, 'junctions'):
                schematic.junctions = []
            schematic.junctions.append(junc)
            
            logger.info(f"Added junction at ({junction.get('x', 0)}, {junction.get('y', 0)})")
            
        except Exception as e:
            logger.error(f"Error adding junction to schematic: {e}")
            import traceback
            logger.error(f"Junction traceback: {traceback.format_exc()}")

    def _add_text_to_schematic(self, schematic: KiSchematic, text: Dict[str, Any]):
        """
        Add a text/label from canvas to KiCad schematic
        """
        # Note: Text/Label support is limited in kiutils 1.4.8
        # Recording text data for future implementation
        logger.info(f"Text data recorded: '{text.get('text', '')}' at ({text.get('x', 0)}, {text.get('y', 0)}) with rotation {text.get('rotation', 0)}")
        
        # TODO: Implement text support when we understand the correct kiutils API
        # The text data is preserved in cached_data for future use

    def _add_net_label_to_schematic(self, schematic: KiSchematic, label: Dict[str, Any]):
        """
        Add a net label from canvas to KiCad schematic
        """
        # Net labels need to be added as raw data since kiutils doesn't have proper support
        # Store for post-processing like wires
        try:
            # Convert pixel to mm
            pixel_to_mm = 0.254
            
            if not hasattr(schematic, '_label_data'):
                schematic._label_data = []
            
            label_data = {
                'text': label.get('text', 'NET_LABEL'),
                'position': {
                    'X': float(label.get('x', 0)) * pixel_to_mm,
                    'Y': float(label.get('y', 0)) * pixel_to_mm
                },
                'angle': float(label.get('rotation', 0))
            }
            
            schematic._label_data.append(label_data)
            logger.info(f"Added net label '{label.get('text', '')}' at ({label.get('x', 0)}, {label.get('y', 0)}) for post-processing")
            
        except Exception as e:
            logger.error(f"Error preparing net label: {e}")
            import traceback
            logger.error(f"Net label traceback: {traceback.format_exc()}")

    def _fix_kiutils_lib_symbols(self, content: str) -> str:
        """
        Fix kiutils lib_symbols issues generically without hardcoding specific symbols
        """
        try:
            logger.info("Fixing kiutils lib_symbols issues...")
            
            # Find all lib_symbols sections
            lib_symbols_pattern = re.compile(r'\(lib_symbols[\s\S]*?\n\s*\)\s*(?=\n)', re.MULTILINE)
            lib_symbols_sections = lib_symbols_pattern.findall(content)
            
            if len(lib_symbols_sections) > 1:
                logger.warning(f"Found {len(lib_symbols_sections)} lib_symbols sections, merging...")
                
                # Extract all symbols from all sections
                all_symbols = {}
                for section in lib_symbols_sections:
                    # Find individual symbols within each section
                    symbol_pattern = re.compile(r'\(symbol\s+"([^"]+)"[\s\S]*?(?=\n\s*\(symbol|\n\s*\))', re.MULTILINE)
                    for match in symbol_pattern.finditer(section):
                        symbol_id = match.group(1)
                        symbol_def = match.group(0)
                        if symbol_id not in all_symbols:
                            all_symbols[symbol_id] = symbol_def
                
                # Remove all lib_symbols sections
                content = lib_symbols_pattern.sub('', content)
                
                # Build a single clean lib_symbols section
                if all_symbols:
                    lib_symbols_lines = ['  (lib_symbols']
                    
                    for symbol_id, symbol_def in sorted(all_symbols.items()):
                        # Fix common issues in symbol definitions
                        fixed_symbol = self._fix_symbol_parentheses(symbol_def)
                        lib_symbols_lines.append(fixed_symbol)
                    
                    lib_symbols_lines.append('  )')
                    
                    # Insert after paper line
                    paper_match = re.search(r'(\(paper[^\)]+\))', content)
                    if paper_match:
                        insert_pos = paper_match.end()
                        content = content[:insert_pos] + '\n\n' + '\n'.join(lib_symbols_lines) + '\n' + content[insert_pos:]
                    else:
                        # Insert after uuid if no paper found
                        uuid_match = re.search(r'(\(uuid[^\)]+\))', content)
                        if uuid_match:
                            insert_pos = uuid_match.end()
                            content = content[:insert_pos] + '\n\n' + '\n'.join(lib_symbols_lines) + '\n' + content[insert_pos:]
            
            elif len(lib_symbols_sections) == 1:
                # Fix the single lib_symbols section
                section = lib_symbols_sections[0]
                fixed_section = self._fix_lib_symbols_section(section)
                content = content.replace(section, fixed_section)
            
            # Remove empty lib_symbols sections
            content = re.sub(r'\(lib_symbols\s*\)', '', content)
            
            return content
            
        except Exception as e:
            logger.error(f"Error fixing lib_symbols: {e}")
            import traceback
            logger.error(traceback.format_exc())
            return content
    
    def _fix_lib_symbols_section(self, section: str) -> str:
        """
        Fix issues within a single lib_symbols section
        """
        try:
            lines = section.split('\n')
            fixed_lines = []
            paren_stack = []
            
            for line in lines:
                # Track parentheses
                for char in line:
                    if char == '(':
                        paren_stack.append('(')
                    elif char == ')':
                        if paren_stack:
                            paren_stack.pop()
                
                fixed_lines.append(line)
            
            # Ensure proper closing
            while len(paren_stack) > 1:  # Keep one for the outer lib_symbols
                fixed_lines.append('  )')
                paren_stack.pop()
            
            return '\n'.join(fixed_lines)
            
        except Exception as e:
            logger.error(f"Error fixing lib_symbols section: {e}")
            return section
    
    def _fix_symbol_parentheses(self, symbol_def: str) -> str:
        """
        Fix parentheses issues in a symbol definition
        """
        try:
            lines = symbol_def.split('\n')
            fixed_lines = []
            paren_count = 0
            indent_stack = []
            
            for line in lines:
                stripped = line.strip()
                if not stripped:
                    fixed_lines.append(line)
                    continue
                
                # Count parentheses
                open_count = line.count('(')
                close_count = line.count(')')
                paren_count += open_count - close_count
                
                # Calculate proper indentation
                if open_count > close_count:
                    current_indent = len(line) - len(line.lstrip())
                    indent_stack.append(current_indent + 2)
                elif close_count > open_count and indent_stack:
                    indent_stack.pop()
                
                fixed_lines.append(line)
            
            # Add missing closing parentheses
            while paren_count > 0:
                indent = indent_stack.pop() if indent_stack else 4
                fixed_lines.append(' ' * indent + ')')
                paren_count -= 1
            
            return '\n'.join(fixed_lines)
            
        except Exception as e:
            logger.error(f"Error fixing symbol parentheses: {e}")
            return symbol_def

    # S3 Integration Methods
    async def save_schematic_to_s3(self, schematic_id: str, content: bytes) -> str:
        """
        Save schematic file to S3
        """
        filename = f"{schematic_id}.kicad_sch"
        s3_key = await self.s3_handler.upload_file(filename, content, "schematics")
        return s3_key

    async def get_schematic_from_s3(self, s3_key: str) -> bytes:
        """
        Get schematic file from S3
        """
        return await self.s3_handler.get_file_content(s3_key) 