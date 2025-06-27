import logging
from typing import Optional, Dict, Any, List, Union
from pathlib import Path
import json
import tempfile
import os

from kiutils.schematic import Schematic as KiSchematic
from kiutils.board import Board as KiBoard
from kiutils.symbol import SymbolLib, Symbol
from kiutils.footprint import Footprint as KiFootprint
from kiutils.libraries import LibTable

from services.storage.s3_file_handler import S3FileHandler
from db.models import Schematic, PCB, Component, Footprint
import re

logger = logging.getLogger(__name__)


class KiCadService:
    """
    Service for handling KiCad file operations using kiutils
    """
    
    def __init__(self, project_id: Optional[str] = None):
        self.project_id = project_id
        self.s3_handler = S3FileHandler(project_id)
    
    # Schematic Operations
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
                            
                            # Simple pin calculation based on component type
                            # This should match the frontend's getComponentPins logic
                            value = canvas_component.get('value', '')
                            reference = canvas_component.get('reference', '')
                            
                            # Default pin configuration for common components
                            # Based on the visual representation in canvas
                            # The simple placeholder is 40x20 pixels
                            # Pins should be at the edges of the visual symbol
                            
                            if reference.startswith('R') or value.upper() == 'R':
                                # Resistor - pins at top and bottom edges
                                # Visual height is about 20 pixels (5.08mm)
                                # Add some extra for pin extension
                                pin_to_pin = 7.62  # 30 pixels total
                                
                                if rotation == 0 or rotation == 180:
                                    # Vertical orientation
                                    pin1 = (x, y - pin_to_pin/2)
                                    pin2 = (x, y + pin_to_pin/2)
                                    pin_positions.append(pin1)
                                    pin_positions.append(pin2)
                                    logger.info(f"  Resistor {reference} vertical pins: top({pin1[0]:.2f}, {pin1[1]:.2f}), bottom({pin2[0]:.2f}, {pin2[1]:.2f})")
                                else:
                                    # Horizontal orientation (90 or 270 degrees)
                                    pin1 = (x - pin_to_pin/2, y)
                                    pin2 = (x + pin_to_pin/2, y)
                                    pin_positions.append(pin1)
                                    pin_positions.append(pin2)
                                    logger.info(f"  Resistor {reference} horizontal pins: left({pin1[0]:.2f}, {pin1[1]:.2f}), right({pin2[0]:.2f}, {pin2[1]:.2f})")
                            
                            elif reference.startswith('C') or value.upper() == 'C':
                                # Capacitor - similar to resistor
                                pin_to_pin = 7.62
                                
                                if rotation == 0 or rotation == 180:
                                    pin_positions.append((x, y - pin_to_pin/2))
                                    pin_positions.append((x, y + pin_to_pin/2))
                                else:
                                    pin_positions.append((x - pin_to_pin/2, y))
                                    pin_positions.append((x + pin_to_pin/2, y))
                            
                            elif 'PWR' in reference or 'GND' in reference or 'power' in symbol.libId.lower():
                                # Power/Ground symbols - single pin
                                if 'GND' in reference or 'GND' in value:
                                    # GND symbol - pin at top
                                    pin_positions.append((x, y))
                                else:
                                    # Power symbols (5V) - pin at bottom
                                    pin_positions.append((x, y))
                            
                            else:
                                # Generic component
                                pin_to_pin = 7.62
                                
                                if rotation == 0 or rotation == 180:
                                    pin_positions.append((x, y - pin_to_pin/2))
                                    pin_positions.append((x, y + pin_to_pin/2))
                                else:
                                    pin_positions.append((x - pin_to_pin/2, y))
                                    pin_positions.append((x + pin_to_pin/2, y))
                            
                            # Log the specific pin positions for debugging
                            if reference.startswith('R') or reference.startswith('C'):
                                recent_pins = pin_positions[-2:] if len(pin_positions) >= 2 else pin_positions
                                for i, (px, py) in enumerate(recent_pins):
                                    logger.info(f"  Pin {i+1} of {reference}: ({px:.2f}, {py:.2f}) - offset from center: ({px-x:.2f}, {py-y:.2f})")
                            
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
            
            # kiutils has issues with lib_symbols formatting, so we'll generate it manually
            # First, remove any existing lib_symbols section
            if '(lib_symbols' in file_content:
                # Find and remove the lib_symbols section
                lib_start = file_content.find('(lib_symbols')
                if lib_start >= 0:
                    # Find the matching closing parenthesis
                    paren_count = 0
                    i = lib_start
                    lib_end = -1
                    while i < len(file_content):
                        if file_content[i] == '(':
                            paren_count += 1
                        elif file_content[i] == ')':
                            paren_count -= 1
                            if paren_count == 0:
                                lib_end = i
                                break
                        i += 1
                    
                    if lib_end > lib_start:
                        # Remove the entire lib_symbols section
                        file_content = file_content[:lib_start].rstrip() + '\n\n' + file_content[lib_end+1:].lstrip()
            
            # Now generate a proper lib_symbols section
            lib_symbols_lines = ['  (lib_symbols']
            
            # Add standard KiCad symbols that are used
            symbols_to_add = set()
            lib_ids = re.findall(r'\(lib_id "([^"]+)"\)', file_content)
            for lib_id in lib_ids:
                symbols_to_add.add(lib_id)
            
            # Add symbol definitions
            for lib_id in sorted(symbols_to_add):
                if lib_id == "Device:R":
                    # Standard resistor symbol
                    lib_symbols_lines.extend([
                        '    (symbol "Device:R" (pin_numbers hide) (pin_names (offset 0)) (in_bom yes) (on_board yes)',
                        '      (property "Reference" "R" (at 2.032 0 90)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Value" "R" (at 0 0 90)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Footprint" "" (at -1.778 0 90)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "Datasheet" "~" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_keywords" "R res resistor" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_description" "Resistor" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_fp_filters" "R_*" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (symbol "R_0_1"',
                        '        (rectangle (start -1.016 -2.54) (end 1.016 2.54)',
                        '          (stroke (width 0.254) (type default))',
                        '          (fill (type none))',
                        '        )',
                        '      )',
                        '      (symbol "R_1_1"',
                        '        (pin passive line (at 0 3.81 270) (length 1.27)',
                        '          (name "~" (effects (font (size 1.27 1.27))))',
                        '          (number "1" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '        (pin passive line (at 0 -3.81 90) (length 1.27)',
                        '          (name "~" (effects (font (size 1.27 1.27))))',
                        '          (number "2" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '      )',
                        '    )'
                    ])
                elif lib_id == "power:GND":
                    # Standard ground symbol
                    lib_symbols_lines.extend([
                        '    (symbol "power:GND" (power) (pin_names (offset 0)) (in_bom yes) (on_board yes)',
                        '      (property "Reference" "#PWR" (at 0 -6.35 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "Value" "GND" (at 0 -3.81 0)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Footprint" "" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "Datasheet" "" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_keywords" "global power" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_description" "Power symbol creates a global label with name \"GND\" , ground" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (symbol "GND_0_1"',
                        '        (polyline',
                        '          (pts',
                        '            (xy 0 0)',
                        '            (xy 0 -1.27)',
                        '            (xy 1.27 -1.27)',
                        '            (xy 0 -2.54)',
                        '            (xy -1.27 -1.27)',
                        '            (xy 0 -1.27)',
                        '          )',
                        '          (stroke (width 0) (type default))',
                        '          (fill (type none))',
                        '        )',
                        '      )',
                        '      (symbol "GND_1_1"',
                        '        (pin power_in line (at 0 0 270) (length 0) hide',
                        '          (name "GND" (effects (font (size 1.27 1.27))))',
                        '          (number "1" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '      )',
                        '    )'
                    ])
                elif lib_id.startswith("Custom:"):
                    # Custom symbol - get from database
                    if hasattr(schematic, 'libSymbols'):
                        for lib_sym in schematic.libSymbols:
                            if hasattr(lib_sym, 'id') and lib_sym.id == lib_id:
                                if hasattr(lib_sym, '_raw_data'):
                                    # Use the properly formatted symbol data
                                    # The _fix_symbol_formatting method already handles extraction
                                    symbol_data = lib_sym.to_sexpr(indent=4)
                                    
                                    # Add the symbol data line by line
                                    for line in symbol_data.split('\n'):
                                        if line.strip():
                                            lib_symbols_lines.append(line)
                                break
            
            lib_symbols_lines.append('  )')
            
            # Insert the lib_symbols section after the paper line
            paper_end = file_content.find('(paper "A4")')
            if paper_end > 0:
                # Find the end of the paper line
                line_end = file_content.find('\n', paper_end)
                if line_end > 0:
                    file_content = (
                        file_content[:line_end+1] + 
                        '\n' + '\n'.join(lib_symbols_lines) + '\n' +
                        file_content[line_end+1:]
                    )
            
            # Debug: Log file content before fix
            logger.info(f"File content length before fix: {len(file_content)} chars")
            logger.info(f"Contains symbols: {'(symbol' in file_content}")
            logger.info(f"Contains wires: {'(wire' in file_content}")
            logger.info(f"Contains labels: {'(label' in file_content}")
            
            # Complete rebuild of lib_symbols section to fix structural issues
            if '(lib_symbols' in file_content:
                logger.info("Rebuilding lib_symbols section")
                
                # Extract components that need symbols
                lib_symbols_lines = ['  (lib_symbols']
                
                # Add standard symbols first
                if 'Device:R' in file_content:
                    lib_symbols_lines.extend([
                        '    (symbol "Device:R" (pin_numbers hide) (pin_names (offset 0)) (in_bom yes) (on_board yes)',
                        '      (property "Reference" "R" (at 2.032 0 90)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Value" "R" (at 0 0 90)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Footprint" "" (at -1.778 0 90)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "Datasheet" "~" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_keywords" "R res resistor" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_description" "Resistor" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_fp_filters" "R_*" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (symbol "R_0_1"',
                        '        (rectangle (start -1.016 -2.54) (end 1.016 2.54)',
                        '          (stroke (width 0.254) (type default))',
                        '          (fill (type none))',
                        '        )',
                        '      )',
                        '      (symbol "R_1_1"',
                        '        (pin passive line (at 0 3.81 270) (length 1.27)',
                        '          (name "~" (effects (font (size 1.27 1.27))))',
                        '          (number "1" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '        (pin passive line (at 0 -3.81 90) (length 1.27)',
                        '          (name "~" (effects (font (size 1.27 1.27))))',
                        '          (number "2" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '      )',
                        '    )'
                    ])
                
                if 'power:GND' in file_content:
                    lib_symbols_lines.extend([
                        '    (symbol "power:GND" (power) (pin_names (offset 0)) (in_bom yes) (on_board yes)',
                        '      (property "Reference" "#PWR" (at 0 -6.35 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "Value" "GND" (at 0 -3.81 0)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Footprint" "" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "Datasheet" "" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_keywords" "global power" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "ki_description" "Power symbol creates a global label with name \\"GND\\" , ground" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (symbol "GND_0_1"',
                        '        (polyline',
                        '          (pts',
                        '            (xy 0 0)',
                        '            (xy 0 -1.27)',
                        '            (xy 1.27 -1.27)',
                        '            (xy 0 -2.54)',
                        '            (xy -1.27 -1.27)',
                        '            (xy 0 -1.27)',
                        '          )',
                        '          (stroke (width 0) (type default))',
                        '          (fill (type none))',
                        '        )',
                        '      )',
                        '      (symbol "GND_1_1"',
                        '        (pin power_in line (at 0 0 270) (length 0) hide',
                        '          (name "GND" (effects (font (size 1.27 1.27))))',
                        '          (number "1" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '      )',
                        '    )'
                    ])
                
                # Add custom OpAmp_Exp symbol with proper structure
                if 'Custom:OpAmp_Exp' in file_content:
                    lib_symbols_lines.extend([
                        '    (symbol "Custom:OpAmp_Exp" (pin_names (offset 1.016)) (in_bom yes) (on_board yes)',
                        '      (property "Reference" "U" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Value" "OpAmp_Exp" (at 0 -2.54 0)',
                        '        (effects (font (size 1.27 1.27)))',
                        '      )',
                        '      (property "Footprint" "" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (property "Datasheet" "" (at 0 0 0)',
                        '        (effects (font (size 1.27 1.27)) hide)',
                        '      )',
                        '      (symbol "OpAmp_Exp_0_1"',
                        '        (polyline',
                        '          (pts (xy -7.0 7.25) (xy 7.0 -1.75) (xy -7.0 -11.75) (xy -7.0 7.25))',
                        '          (stroke (width 0.254) (type default))',
                        '          (fill (type none))',
                        '        )',
                        '      )',
                        '      (symbol "OpAmp_Exp_1_1"',
                        '        (pin passive line (at -7.0 3.25 180) (length 2.0)',
                        '          (name "Pin1" (effects (font (size 1.27 1.27))))',
                        '          (number "1" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '        (pin passive line (at -7.0 -7.75 180) (length 2.0)',
                        '          (name "Pin2" (effects (font (size 1.27 1.27))))',
                        '          (number "2" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '        (pin passive line (at 7.0 -1.75 0) (length 2.0)',
                        '          (name "Pin3" (effects (font (size 1.27 1.27))))',
                        '          (number "3" (effects (font (size 1.27 1.27))))',
                        '        )',
                        '      )',
                        '    )'
                    ])
                
                lib_symbols_lines.append('  )')
                
                # Find where lib_symbols starts and where the symbol instances start
                lib_start = file_content.find('(lib_symbols')
                symbol_start = file_content.find('\n\n  (symbol (lib_id')
                
                if lib_start >= 0 and symbol_start > lib_start:
                    # Replace the broken lib_symbols with our clean version
                    before = file_content[:lib_start]
                    after = file_content[symbol_start:]
                    file_content = before + '\n'.join(lib_symbols_lines) + after
                    logger.info("Rebuilt lib_symbols section successfully")
            
            # Debug: Log file content after fix
            logger.info(f"File content length after fix: {len(file_content)} chars")
            
            # Manually add symbol instances if missing
            if hasattr(schematic, 'schematicSymbols') and len(schematic.schematicSymbols) > 0:
                if not re.search(r'\(symbol\s*\(lib_id', file_content):
                    logger.info("Manually adding symbol instances")
                    
                    # Find where to insert (before sheet_instances)
                    sheet_pos = file_content.find('(sheet_instances')
                    if sheet_pos > 0:
                        # Build symbol instance strings
                        symbol_lines = []
                        for sym in schematic.schematicSymbols:
                            lib_id = getattr(sym, 'libId', 'Device:R')
                            uuid = getattr(sym, 'uuid', '')
                            pos = getattr(sym, 'position', None)
                            
                            if pos:
                                x = getattr(pos, 'X', 0)
                                y = getattr(pos, 'Y', 0)
                                angle = getattr(sym, 'angle', 0) if hasattr(sym, 'angle') else 0
                                
                                symbol_lines.append(f'\n  (symbol (lib_id "{lib_id}") (at {x} {y} {angle}) (unit 1)')
                                symbol_lines.append(f'    (in_bom yes) (on_board yes)')
                                symbol_lines.append(f'    (uuid {uuid})')
                                
                                # Add properties
                                if hasattr(sym, 'properties'):
                                    for prop in sym.properties:
                                        key = getattr(prop, 'key', '')
                                        value = getattr(prop, 'value', '')
                                        prop_pos = getattr(prop, 'position', None)
                                        if prop_pos:
                                            px = getattr(prop_pos, 'X', x)
                                            py = getattr(prop_pos, 'Y', y)
                                            symbol_lines.append(f'    (property "{key}" "{value}" (at {px} {py} 0))')
                                
                                symbol_lines.append('  )')
                        
                        # Insert symbols
                        file_content = file_content[:sheet_pos] + ''.join(symbol_lines) + '\n\n  ' + file_content[sheet_pos:]
            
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
            
            # Add wire data if present
            if hasattr(schematic, '_wire_data') and schematic._wire_data:
                # Find where to insert wires (after symbols, before sheet_instances)
                wire_lines = []
                for wire in schematic._wire_data:
                    points = wire['points']
                    # Build the pts list with all points
                    pts_list = ' '.join([f'(xy {p["X"]} {p["Y"]})' for p in points])
                    wire_lines.append(f'  (wire (pts {pts_list}))')
                
                # Insert wires before sheet_instances
                if '(sheet_instances' in file_content:
                    parts = file_content.split('(sheet_instances')
                    file_content = parts[0] + '\n'.join(wire_lines) + '\n\n  (sheet_instances' + parts[1]
                    logger.info(f"Inserted {len(wire_lines)} wires with multiple segments")
            
            # Add net label data if present
            if hasattr(schematic, '_label_data') and schematic._label_data:
                label_lines = []
                for label in schematic._label_data:
                    # KiCad label format: (label "text" (at x y angle))
                    # Always include angle - KiCad requires it
                    angle = label['angle']
                    label_lines.append(f'  (label "{label["text"]}" (at {label["position"]["X"]} {label["position"]["Y"]} {angle}))')
                
                # Insert labels before sheet_instances
                if '(sheet_instances' in file_content:
                    parts = file_content.split('(sheet_instances')
                    file_content = parts[0] + '\n'.join(label_lines) + '\n\n  (sheet_instances' + parts[1]
                    logger.info(f"Inserted {len(label_lines)} net labels")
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
                lib_name = comp_data.get("library_name", "Device")
                symbol_name = comp_data.get("symbol_name", comp_data.get("name", "R"))
                symbol.libId = f"{lib_name}:{symbol_name}"
            else:
                # Use standard KiCad library references
                value = component.get('value', 'R')
                reference = component.get('reference', '')
                
                # Map based on reference or value
                if 'GND' in reference or 'GND' in value:
                    symbol.libId = "power:GND"
                elif '5V' in value or 'VCC' in reference or 'VDD' in reference:
                    symbol.libId = "power:+5V"
                elif value.upper() == 'R' or reference.startswith('R'):
                    symbol.libId = "Device:R"
                elif value.upper() == 'C' or reference.startswith('C'):
                    symbol.libId = "Device:C"
                elif value.upper() == 'L' or reference.startswith('L'):
                    symbol.libId = "Device:L"
                else:
                    symbol.libId = "Device:R"  # Default to resistor
            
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
            
            # Fetch component from database to get symbol_data
            component_id = component.get("componentId")
            if component_id and db_session:
                from db.ops.component_ops import ComponentOps
                db_component = await ComponentOps.get_by_id(db_session, component_id)
                if db_component and db_component.symbol_data:
                    self._ensure_lib_symbol(schematic, symbol.libId, component.get('value', 'R'), db_component.symbol_data)
                    logger.info(f"Symbol {symbol.libId} will use KiCad's built-in library")
                else:
                    logger.warning(f"Component {component_id} not found in database or has no symbol_data")
            else:
                logger.warning(f"No componentId for component {component.get('reference', 'unknown')}")
            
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
    
    def _ensure_lib_symbol(self, schematic: KiSchematic, lib_id: str, value: str, symbol_data: str):
        """
        Ensure the symbol library definition exists in the schematic
        """
        try:
            # Initialize libSymbols if not present
            if not hasattr(schematic, 'libSymbols'):
                schematic.libSymbols = []
            
            # Check if symbol already exists
            for lib_sym in schematic.libSymbols:
                if hasattr(lib_sym, 'id') and lib_sym.id == lib_id:
                    return  # Already exists
            
            # Parse the symbol data and add it to libSymbols
            from kiutils.symbol import Symbol as LibSymbol
            
            # Log the raw symbol data to debug
            logger.info(f"Raw symbol_data for {lib_id} (first 200 chars): {symbol_data[:200]}...")
            
            # Create a pseudo symbol object that preserves the raw data
            class PseudoSymbol:
                def __init__(self, id, raw_data):
                    self.id = id
                    self._raw_data = raw_data
                
                def to_sexpr(self, indent=0):
                    """Return the raw symbol data for serialization"""
                    # First, fix any formatting issues in the raw data
                    fixed_data = self._fix_symbol_formatting(self._raw_data)
                    
                    # Add proper indentation to each line
                    lines = fixed_data.split('\n')
                    indented_lines = []
                    for i, line in enumerate(lines):
                        if i == 0:
                            # First line gets the base indent
                            indented_lines.append(' ' * indent + line)
                        else:
                            # Subsequent lines get indent + 2 (or maintain their relative indent)
                            if line.strip():  # Only indent non-empty lines
                                # Count existing spaces to maintain relative indentation
                                existing_indent = len(line) - len(line.lstrip())
                                indented_lines.append(' ' * (indent + existing_indent) + line.lstrip())
                            else:
                                indented_lines.append('')  # Keep empty lines empty
                    return '\n'.join(indented_lines)
                
                def _fix_symbol_formatting(self, data):
                    """Fix common formatting issues in symbol data"""
                    # First, extract just the symbol definition if it's wrapped in kicad_symbol_lib
                    if '(kicad_symbol_lib' in data:
                        # More robust extraction using regex to find all symbols
                        import re
                        
                        # Find all symbol definitions (there should be only one per file)
                        # Look for (symbol "Name" ... ) blocks
                        symbol_pattern = r'\(symbol\s+"[^"]+"[^\(]*(?:\([^\)]*\))*[^\)]*\)'
                        
                        # But we need a more careful approach - parse S-expressions properly
                        # Find where (symbol starts
                        symbol_start = data.find('(symbol "')
                        if symbol_start >= 0:
                            # Count parentheses to find the matching end
                            paren_count = 0
                            i = symbol_start
                            in_string = False
                            escape_next = False
                            
                            while i < len(data):
                                char = data[i]
                                
                                # Handle string literals to avoid counting parens inside strings
                                if not escape_next:
                                    if char == '"' and not in_string:
                                        in_string = True
                                    elif char == '"' and in_string:
                                        in_string = False
                                    elif char == '\\' and in_string:
                                        escape_next = True
                                        i += 1
                                        continue
                                    
                                    # Count parentheses only outside of strings
                                    if not in_string:
                                        if char == '(':
                                            paren_count += 1
                                        elif char == ')':
                                            paren_count -= 1
                                            if paren_count == 0:
                                                # Found the matching closing parenthesis
                                                data = data[symbol_start:i+1]
                                                logger.info("Extracted symbol definition from kicad_symbol_lib wrapper")
                                                break
                                else:
                                    escape_next = False
                                
                                i += 1
                    
                    # Ensure all symbol units are properly closed
                    lines = data.split('\n')
                    fixed_lines = []
                    paren_count = 0
                    unit_open = False
                    
                    for i, line in enumerate(lines):
                        stripped = line.strip()
                        
                        # Count parentheses
                        paren_count += line.count('(') - line.count(')')
                        
                        # Check if we're starting a new symbol unit
                        if '(symbol "' in stripped and '_' in stripped and '_1"' in stripped:
                            if unit_open and paren_count > 1:
                                # Previous unit wasn't closed, add closing parens
                                while paren_count > 1:
                                    fixed_lines.append('  ' + ')' * min(paren_count - 1, 3))
                                    paren_count -= min(paren_count - 1, 3)
                            unit_open = True
                        
                        fixed_lines.append(line)
                    
                    # Ensure we close any remaining open parentheses
                    while paren_count > 0:
                        fixed_lines.append('  ' + ')')
                        paren_count -= 1
                    
                    return '\n'.join(fixed_lines)
            
            # Store the symbol data exactly as provided from database
            # Don't try to parse and re-serialize which might corrupt it
            if symbol_data.strip().startswith('(symbol'):
                # Already has symbol wrapper, ensure it has correct ID
                import re
                # Replace the symbol ID with the expected lib_id
                fixed_data = re.sub(
                    r'\(symbol\s+"[^"]*"',
                    f'(symbol "{lib_id}"',
                    symbol_data.strip(),
                    count=1
                )
                pseudo_sym = PseudoSymbol(lib_id, fixed_data)
            else:
                # Needs symbol wrapper
                wrapped_data = f'(symbol "{lib_id}" {symbol_data.strip()})'
                pseudo_sym = PseudoSymbol(lib_id, wrapped_data)
            
            schematic.libSymbols.append(pseudo_sym)
            logger.info(f"Added symbol definition for {lib_id} using raw symbol data from database")
            
        except Exception as e:
            logger.warning(f"Could not add library symbol for {lib_id}: {e}")
    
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
                
                # Snap to pins for first and last points, or all points
                orig_x, orig_y = x, y
                x, y = snap_to_pin(x, y)
                if (orig_x, orig_y) != (x, y):
                    logger.info(f"    Snapped from ({orig_x:.2f}, {orig_y:.2f}) to ({x:.2f}, {y:.2f})")
                
                # Only add point if it's different from the last one (avoid duplicates)
                new_point = {'X': x, 'Y': y}
                if not wire_points or (wire_points[-1]['X'] != x or wire_points[-1]['Y'] != y):
                    wire_points.append(new_point)
                else:
                    logger.info(f"    Skipping duplicate point at ({x:.2f}, {y:.2f})")
            
            # Add wire segments to schematic data
            if len(wire_points) >= 2:
                # Add to temporary wire list for post-processing
                if not hasattr(schematic, '_wire_data'):
                    schematic._wire_data = []
                
                # Process wire segments with orthogonal routing
                if len(wire_points) == 2:
                    # Simple two-point wire - convert to orthogonal if diagonal
                    p1, p2 = wire_points[0], wire_points[1]
                    
                    # Check if diagonal
                    if abs(p2['X'] - p1['X']) > 0.01 and abs(p2['Y'] - p1['Y']) > 0.01:
                        logger.info(f"  Converting diagonal wire to orthogonal segments")
                        
                        # Decide routing preference based on relative positions
                        # If horizontal distance is greater, go horizontal first
                        prefer_h_first = abs(p2['X'] - p1['X']) > abs(p2['Y'] - p1['Y'])
                        
                        orthogonal_points = make_orthogonal_path(p1, p2, prefer_h_first)
                        
                        # Create segments for each pair of consecutive points
                        for i in range(len(orthogonal_points) - 1):
                            segment = {
                                'points': [orthogonal_points[i], orthogonal_points[i + 1]]
                            }
                            schematic._wire_data.append(segment)
                            logger.info(f"  Created orthogonal segment: ({orthogonal_points[i]['X']:.2f}, {orthogonal_points[i]['Y']:.2f}) -> ({orthogonal_points[i+1]['X']:.2f}, {orthogonal_points[i+1]['Y']:.2f})")
                    else:
                        # Already horizontal or vertical
                        wire_segment = {
                            'points': wire_points
                        }
                        schematic._wire_data.append(wire_segment)
                        logger.info(f"  Created straight wire: ({p1['X']:.2f}, {p1['Y']:.2f}) -> ({p2['X']:.2f}, {p2['Y']:.2f})")
                else:
                    # Multi-point wire - process each segment
                    logger.info(f"  Multi-point wire with {len(wire_points)} points detected")
                    
                    segments_created = 0
                    for i in range(len(wire_points) - 1):
                        p1 = wire_points[i]
                        p2 = wire_points[i + 1]
                        
                        # Check if this segment is diagonal
                        if abs(p2['X'] - p1['X']) > 0.01 and abs(p2['Y'] - p1['Y']) > 0.01:
                            logger.info(f"    Converting diagonal segment {i} to orthogonal")
                            
                            # For multi-segment wires, prefer routing that maintains direction
                            # when possible to avoid zig-zag patterns
                            prefer_h_first = True
                            if i > 0:
                                # Check previous segment direction
                                prev = wire_points[i - 1]
                                if abs(p1['X'] - prev['X']) < 0.01:  # Previous was vertical
                                    prefer_h_first = True  # Go horizontal next
                                else:  # Previous was horizontal
                                    prefer_h_first = False  # Go vertical next
                            
                            orthogonal_points = make_orthogonal_path(p1, p2, prefer_h_first)
                            
                            # Skip the first point to avoid duplication with previous segment
                            start_idx = 1 if i > 0 and len(orthogonal_points) > 2 else 0
                            
                            for j in range(start_idx, len(orthogonal_points) - 1):
                                segment = {
                                    'points': [orthogonal_points[j], orthogonal_points[j + 1]]
                                }
                                schematic._wire_data.append(segment)
                                segments_created += 1
                                logger.info(f"    Segment {segments_created}: ({orthogonal_points[j]['X']:.2f}, {orthogonal_points[j]['Y']:.2f}) -> ({orthogonal_points[j+1]['X']:.2f}, {orthogonal_points[j+1]['Y']:.2f})")
                        else:
                            # Already horizontal or vertical
                            segment = {
                                'points': [p1, p2]
                            }
                            schematic._wire_data.append(segment)
                            segments_created += 1
                            logger.info(f"    Segment {segments_created}: ({p1['X']:.2f}, {p1['Y']:.2f}) -> ({p2['X']:.2f}, {p2['Y']:.2f})")
                    
                    logger.info(f"  Total segments created: {segments_created}")
                
                logger.info(f"Wire processing complete with {len(schematic._wire_data)} segments in _wire_data")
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
    
    def _fix_schematic_format(self, content: str) -> str:
        """
        Fix common kiutils formatting issues in generated schematic files
        """
        try:
            import re
            
            logger.info("Fixing schematic format issues...")
            
            # Only fix the specific kicad_symbol_lib issue inside lib_symbols
            # without breaking the overall structure
            
            fixed_content = []
            lines = content.split('\n')
            inside_lib_symbols = False
            inside_custom_symbol = False
            skip_until_symbol_end = False
            paren_count = 0
            
            for i, line in enumerate(lines):
                stripped = line.strip()
                
                # Track if we're inside lib_symbols
                if '(lib_symbols' in line:
                    inside_lib_symbols = True
                    fixed_content.append(line)
                    continue
                elif inside_lib_symbols and stripped == ')':
                    # Check if this closes lib_symbols by counting parens
                    temp_count = 1  # for the opening lib_symbols
                    for j in range(len(fixed_content)):
                        temp_count += fixed_content[j].count('(') - fixed_content[j].count(')')
                    if temp_count == 1:  # This ) closes lib_symbols
                        inside_lib_symbols = False
                
                # Inside lib_symbols, handle kicad_symbol_lib
                if inside_lib_symbols:
                    if '(kicad_symbol_lib' in line:
                        # Skip this line and mark to skip until we find the real symbol
                        skip_until_symbol_end = True
                        paren_count = 1  # for the kicad_symbol_lib opening
                        continue
                    elif skip_until_symbol_end:
                        # Count parentheses to know when kicad_symbol_lib ends
                        for char in line:
                            if char == '(':
                                paren_count += 1
                            elif char == ')':
                                paren_count -= 1
                        
                        # Skip lines that are part of kicad_symbol_lib
                        if paren_count > 0:
                            # But keep the actual symbol definition lines
                            if stripped.startswith('(symbol "') and 'Custom:' not in line:
                                # This is the inner symbol definition, keep it
                                fixed_content.append(line)
                            elif stripped.startswith('(property') or stripped.startswith('(pin'):
                                fixed_content.append(line)
                            elif stripped.startswith('(polyline') or stripped.startswith('(rectangle'):
                                fixed_content.append(line)
                            elif stripped.startswith('(stroke') or stripped.startswith('(fill'):
                                fixed_content.append(line)
                            elif stripped.startswith('(pts') or stripped.startswith('(xy'):
                                fixed_content.append(line)
                            elif stripped == ')':
                                fixed_content.append(line)
                            continue
                        else:
                            # kicad_symbol_lib block ended
                            skip_until_symbol_end = False
                            # Skip the extra closing parens
                            if stripped == '))' or stripped == ')':
                                continue
                
                # Keep all other lines
                fixed_content.append(line)
            
            result = '\n'.join(fixed_content)
            logger.info("Schematic format fixes applied")
            return result
            
        except Exception as e:
            logger.error(f"Error fixing schematic format: {e}")
            import traceback
            logger.error(traceback.format_exc())
            # Return original content if fixing fails
            return content
    
    
    # PCB Operations
    async def parse_pcb(self, file_content: bytes) -> Dict[str, Any]:
        """
        Parse a KiCad PCB file and extract relevant data
        """
        try:
            # Write content to temporary file
            with tempfile.NamedTemporaryFile(mode='wb', suffix='.kicad_pcb', delete=False) as tmp:
                tmp.write(file_content)
                tmp_path = tmp.name
            
            # Parse with kiutils
            board = KiBoard.from_file(tmp_path)
            
            # Extract PCB data
            data = {
                "version": getattr(board, 'version', None),
                "generator": getattr(board, 'generator', None),
                "general": {},
                "page": None,
                "layers": [],
                "setup": {},
                "footprints": [],
                "tracks": [],
                "vias": [],
                "zones": [],
                "dimensions": {
                    "min_x": float('inf'),
                    "min_y": float('inf'),
                    "max_x": float('-inf'),
                    "max_y": float('-inf')
                }
            }
            
            # Extract page settings
            if hasattr(board, 'page') and board.page:
                page = board.page
                if hasattr(page, '__dict__'):
                    # Convert object to dict
                    data["page"] = {
                        "size": getattr(page, 'size', 'A4'),
                        "width": getattr(page, 'width', None),
                        "height": getattr(page, 'height', None),
                        "portrait": getattr(page, 'portrait', False) if hasattr(page, 'portrait') else False
                    }
                elif isinstance(page, str):
                    data["page"] = {"size": page}
                else:
                    data["page"] = str(page)  # Fallback to string representation
            
            # Extract general info
            if hasattr(board, 'general') and board.general:
                data["general"] = {
                    "thickness": getattr(board.general, 'thickness', 1.6),
                    "drawings": getattr(board.general, 'drawings', 0),
                    "tracks": getattr(board.general, 'tracks', 0),
                    "zones": getattr(board.general, 'zones', 0),
                    "modules": getattr(board.general, 'modules', 0),
                    "nets": getattr(board.general, 'nets', 0)
                }
            
            # Extract setup info
            if hasattr(board, 'setup') and board.setup:
                data["setup"] = {
                    "stackup": None,
                    "pad_to_mask_clearance": getattr(board.setup, 'padToMaskClearance', 0),
                    "solder_mask_min_width": getattr(board.setup, 'solderMaskMinWidth', 0),
                    "pcb_text_size": None
                }
                
                # Handle stackup
                if hasattr(board.setup, 'stackup') and board.setup.stackup:
                    stackup = board.setup.stackup
                    if hasattr(stackup, '__dict__'):
                        # Convert stackup object to dict
                        data["setup"]["stackup"] = {
                            "layers": [],
                            "copper_finish": getattr(stackup, 'copperFinish', None),
                            "dielectric_constraints": getattr(stackup, 'dielectricConstraints', None),
                            "edge_connector": getattr(stackup, 'edgeConnector', None),
                            "castellated_pads": getattr(stackup, 'castellatedPads', False)
                        }
                        # Extract stackup layers if available
                        if hasattr(stackup, 'layers'):
                            for layer in stackup.layers:
                                layer_data = {
                                    "name": getattr(layer, 'name', ''),
                                    "type": getattr(layer, 'type', ''),
                                    "thickness": getattr(layer, 'thickness', 0),
                                    "material": getattr(layer, 'material', ''),
                                    "epsilon_r": getattr(layer, 'epsilonR', 0),
                                    "loss_tangent": getattr(layer, 'lossTangent', 0)
                                }
                                data["setup"]["stackup"]["layers"].append(layer_data)
                    else:
                        data["setup"]["stackup"] = str(stackup)  # Fallback
                
                if hasattr(board.setup, 'pcbTextSize') and board.setup.pcbTextSize:
                    data["setup"]["pcb_text_size"] = {
                        "width": getattr(board.setup.pcbTextSize, 'X', 1),
                        "height": getattr(board.setup.pcbTextSize, 'Y', 1)
                    }
            
            # Extract layers
            if hasattr(board, 'layers'):
                for layer in board.layers:
                    data["layers"].append({
                        "ordinal": getattr(layer, 'ordinal', 0),
                        "name": getattr(layer, 'name', ""),
                        "type": getattr(layer, 'type', ""),
                        "user": getattr(layer, 'user', False)
                    })
            
            # Extract footprints
            if hasattr(board, 'footprints'):
                for fp in board.footprints:
                    fp_data = {
                        "reference": getattr(fp, 'reference', ""),
                        "value": getattr(fp, 'value', ""),
                        "position": {"x": 0, "y": 0, "angle": 0},
                        "layer": getattr(fp, 'layer', "F.Cu"),
                        "uuid": getattr(fp, 'uuid', None),
                        "pads": []
                    }
                    
                    # Extract position
                    if hasattr(fp, 'position') and fp.position:
                        fp_data["position"]["x"] = getattr(fp.position, 'X', 0)
                        fp_data["position"]["y"] = getattr(fp.position, 'Y', 0)
                        fp_data["position"]["angle"] = getattr(fp.position, 'angle', 0)
                    
                    # Extract pads
                    if hasattr(fp, 'pads'):
                        for pad in fp.pads:
                            pad_data = {
                                "number": getattr(pad, 'number', ""),
                                "type": getattr(pad, 'type', ""),
                                "shape": getattr(pad, 'shape', ""),
                                "position": {"x": 0, "y": 0},
                                "size": {"x": 0, "y": 0},
                                "layers": getattr(pad, 'layers', [])
                            }
                            
                            if hasattr(pad, 'position') and pad.position:
                                pad_data["position"]["x"] = getattr(pad.position, 'X', 0)
                                pad_data["position"]["y"] = getattr(pad.position, 'Y', 0)
                            
                            if hasattr(pad, 'size') and pad.size:
                                pad_data["size"]["x"] = getattr(pad.size, 'X', 0)
                                pad_data["size"]["y"] = getattr(pad.size, 'Y', 0)
                            
                            fp_data["pads"].append(pad_data)
                    
                    data["footprints"].append(fp_data)
                    
                    # Update board dimensions
                    if hasattr(fp, 'position') and fp.position:
                        x = getattr(fp.position, 'X', 0)
                        y = getattr(fp.position, 'Y', 0)
                        data["dimensions"]["min_x"] = min(data["dimensions"]["min_x"], x)
                        data["dimensions"]["min_y"] = min(data["dimensions"]["min_y"], y)
                        data["dimensions"]["max_x"] = max(data["dimensions"]["max_x"], x)
                        data["dimensions"]["max_y"] = max(data["dimensions"]["max_y"], y)
            
            # Extract tracks
            if hasattr(board, 'tracks'):
                for track in board.tracks:
                    track_data = {
                        "start": {"x": 0, "y": 0},
                        "end": {"x": 0, "y": 0},
                        "width": getattr(track, 'width', 0),
                        "layer": getattr(track, 'layer', ""),
                        "net": getattr(track, 'net', 0)
                    }
                    
                    if hasattr(track, 'start') and track.start:
                        track_data["start"]["x"] = getattr(track.start, 'X', 0)
                        track_data["start"]["y"] = getattr(track.start, 'Y', 0)
                    
                    if hasattr(track, 'end') and track.end:
                        track_data["end"]["x"] = getattr(track.end, 'X', 0)
                        track_data["end"]["y"] = getattr(track.end, 'Y', 0)
                    
                    data["tracks"].append(track_data)
            
            # Extract vias
            if hasattr(board, 'vias'):
                for via in board.vias:
                    via_data = {
                        "position": {"x": 0, "y": 0},
                        "size": getattr(via, 'size', 0),
                        "drill": getattr(via, 'drill', 0),
                        "layers": getattr(via, 'layers', []),
                        "net": getattr(via, 'net', 0)
                    }
                    
                    if hasattr(via, 'position') and via.position:
                        via_data["position"]["x"] = getattr(via.position, 'X', 0)
                        via_data["position"]["y"] = getattr(via.position, 'Y', 0)
                    
                    data["vias"].append(via_data)
            
            # Calculate board dimensions
            if data["dimensions"]["min_x"] != float('inf'):
                data["dimensions"]["width"] = data["dimensions"]["max_x"] - data["dimensions"]["min_x"]
                data["dimensions"]["height"] = data["dimensions"]["max_y"] - data["dimensions"]["min_y"]
            else:
                data["dimensions"]["width"] = 0
                data["dimensions"]["height"] = 0
            
            return data
            
        except Exception as e:
            logger.error(f"Error parsing PCB: {e}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                os.unlink(tmp_path)
    
    async def create_pcb(self, pcb_data: Dict[str, Any]) -> bytes:
        """
        Create a KiCad PCB file from data
        """
        try:
            # Create new board
            board = KiBoard.create_new()
            
            # Set basic properties
            if "page" in pcb_data:
                board.page = pcb_data["page"]
            
            # Add footprints, tracks, etc. based on pcb_data
            # This would be implemented based on the specific requirements
            
            # Write to temporary file
            with tempfile.NamedTemporaryFile(mode='w', suffix='.kicad_pcb', delete=False) as tmp:
                tmp_path = tmp.name
            
            board.to_file(tmp_path)
            
            # Read file content
            with open(tmp_path, 'rb') as f:
                content = f.read()
            
            return content
            
        except Exception as e:
            logger.error(f"Error creating PCB: {e}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                os.unlink(tmp_path)
    
    # Symbol Library Operations
    async def parse_symbol_library(self, file_content: bytes) -> List[Dict[str, Any]]:
        """
        Parse a KiCad symbol library file
        """
        try:
            # Write content to temporary file
            with tempfile.NamedTemporaryFile(mode='wb', suffix='.kicad_sym', delete=False) as tmp:
                tmp.write(file_content)
                tmp_path = tmp.name
            
            # Parse with kiutils
            lib = SymbolLib.from_file(tmp_path)
            
            symbols = []
            for symbol in lib.symbols:
                symbol_data = {
                    "id": getattr(symbol, 'id', None),
                    "extends": getattr(symbol, 'extends', None),
                    "pin_numbers": {
                        "hide": False
                    },
                    "pin_names": {
                        "hide": False,
                        "offset": 0
                    },
                    "in_bom": getattr(symbol, 'inBom', True),
                    "on_board": getattr(symbol, 'onBoard', True),
                    "properties": {},
                    "units": []
                }
                
                # Extract pin numbers settings
                if hasattr(symbol, 'pinNumbers') and symbol.pinNumbers:
                    symbol_data["pin_numbers"]["hide"] = getattr(symbol.pinNumbers, 'hide', False)
                
                # Extract pin names settings
                if hasattr(symbol, 'pinNames') and symbol.pinNames:
                    symbol_data["pin_names"]["hide"] = getattr(symbol.pinNames, 'hide', False)
                    symbol_data["pin_names"]["offset"] = getattr(symbol.pinNames, 'offset', 0)
                
                # Extract properties
                if hasattr(symbol, 'properties'):
                    for prop in symbol.properties:
                        if hasattr(prop, 'key') and hasattr(prop, 'value'):
                            prop_data = {
                                "value": prop.value,
                                "position": None,
                                "effects": {
                                    "font_size": None,
                                    "hide": False
                                }
                            }
                            
                            if hasattr(prop, 'position') and prop.position:
                                prop_data["position"] = {
                                    "x": getattr(prop.position, 'X', 0),
                                    "y": getattr(prop.position, 'Y', 0)
                                }
                            
                            if hasattr(prop, 'effects') and prop.effects:
                                if hasattr(prop.effects, 'hide'):
                                    prop_data["effects"]["hide"] = prop.effects.hide
                                if hasattr(prop.effects, 'font') and prop.effects.font:
                                    if hasattr(prop.effects.font, 'size') and prop.effects.font.size:
                                        prop_data["effects"]["font_size"] = getattr(prop.effects.font.size, 'X', None)
                            
                            symbol_data["properties"][prop.key] = prop_data
                
                symbols.append(symbol_data)
            
            return symbols
            
        except Exception as e:
            logger.error(f"Error parsing symbol library: {e}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                os.unlink(tmp_path)
    
    # Footprint Operations
    async def parse_footprint(self, file_content: bytes) -> Dict[str, Any]:
        """
        Parse a KiCad footprint file
        """
        try:
            # Write content to temporary file
            with tempfile.NamedTemporaryFile(mode='wb', suffix='.kicad_mod', delete=False) as tmp:
                tmp.write(file_content)
                tmp_path = tmp.name
            
            # Parse with kiutils
            footprint = KiFootprint.from_file(tmp_path)
            
            # Extract footprint data
            data = {
                "name": getattr(footprint, 'name', ""),
                "version": getattr(footprint, 'version', None),
                "generator": getattr(footprint, 'generator', None),
                "layer": getattr(footprint, 'layer', "F.Cu"),
                "description": getattr(footprint, 'description', ""),
                "tags": getattr(footprint, 'tags', ""),
                "attributes": getattr(footprint, 'attributes', None),
                "pads": [],
                "graphics": [],
                "dimensions": {
                    "min_x": float('inf'),
                    "min_y": float('inf'),
                    "max_x": float('-inf'),
                    "max_y": float('-inf')
                }
            }
            
            # Extract pads
            if hasattr(footprint, 'pads'):
                for pad in footprint.pads:
                    pad_data = {
                        "number": getattr(pad, 'number', ""),
                        "type": getattr(pad, 'type', ""),
                        "shape": getattr(pad, 'shape', ""),
                        "position": {"x": 0, "y": 0, "angle": 0},
                        "size": {"x": 0, "y": 0},
                        "drill": None,
                        "layers": getattr(pad, 'layers', [])
                    }
                    
                    if hasattr(pad, 'position') and pad.position:
                        pad_data["position"]["x"] = getattr(pad.position, 'X', 0)
                        pad_data["position"]["y"] = getattr(pad.position, 'Y', 0)
                        pad_data["position"]["angle"] = getattr(pad.position, 'angle', 0)
                    
                    if hasattr(pad, 'size') and pad.size:
                        pad_data["size"]["x"] = getattr(pad.size, 'X', 0)
                        pad_data["size"]["y"] = getattr(pad.size, 'Y', 0)
                    
                    if hasattr(pad, 'drill') and pad.drill:
                        pad_data["drill"] = {
                            "diameter": getattr(pad.drill, 'diameter', 0),
                            "offset": None
                        }
                        if hasattr(pad.drill, 'offset') and pad.drill.offset:
                            pad_data["drill"]["offset"] = {
                                "x": getattr(pad.drill.offset, 'X', 0),
                                "y": getattr(pad.drill.offset, 'Y', 0)
                            }
                    
                    data["pads"].append(pad_data)
                    
                    # Update dimensions
                    if hasattr(pad, 'position') and pad.position and hasattr(pad, 'size') and pad.size:
                        x = getattr(pad.position, 'X', 0)
                        y = getattr(pad.position, 'Y', 0)
                        sx = getattr(pad.size, 'X', 0)
                        sy = getattr(pad.size, 'Y', 0)
                        data["dimensions"]["min_x"] = min(data["dimensions"]["min_x"], x - sx/2)
                        data["dimensions"]["min_y"] = min(data["dimensions"]["min_y"], y - sy/2)
                        data["dimensions"]["max_x"] = max(data["dimensions"]["max_x"], x + sx/2)
                        data["dimensions"]["max_y"] = max(data["dimensions"]["max_y"], y + sy/2)
            
            # Extract graphics (lines, arcs, circles, text)
            if hasattr(footprint, 'graphicItems'):
                for item in footprint.graphicItems:
                    if hasattr(item, 'start') and hasattr(item, 'end'):  # Line
                        data["graphics"].append({
                            "type": "line",
                            "start": {
                                "x": getattr(item.start, 'X', 0),
                                "y": getattr(item.start, 'Y', 0)
                            },
                            "end": {
                                "x": getattr(item.end, 'X', 0),
                                "y": getattr(item.end, 'Y', 0)
                            },
                            "width": getattr(item, 'width', 0),
                            "layer": getattr(item, 'layer', "")
                        })
                    elif hasattr(item, 'center') and hasattr(item, 'radius'):  # Circle
                        data["graphics"].append({
                            "type": "circle",
                            "center": {
                                "x": getattr(item.center, 'X', 0),
                                "y": getattr(item.center, 'Y', 0)
                            },
                            "radius": getattr(item, 'radius', 0),
                            "width": getattr(item, 'width', 0),
                            "layer": getattr(item, 'layer', "")
                        })
            
            # Calculate footprint dimensions
            if data["dimensions"]["min_x"] != float('inf'):
                data["dimensions"]["width"] = data["dimensions"]["max_x"] - data["dimensions"]["min_x"]
                data["dimensions"]["height"] = data["dimensions"]["max_y"] - data["dimensions"]["min_y"]
            else:
                data["dimensions"]["width"] = 0
                data["dimensions"]["height"] = 0
            
            data["pad_count"] = len(data["pads"])
            
            return data
            
        except Exception as e:
            logger.error(f"Error parsing footprint: {e}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                os.unlink(tmp_path)
    
    # S3 Integration Methods
    async def save_schematic_to_s3(self, schematic_id: str, content: bytes) -> str:
        """
        Save schematic file to S3
        """
        filename = f"{schematic_id}.kicad_sch"
        s3_key = await self.s3_handler.upload_file(filename, content, "schematics")
        return s3_key
    
    async def save_pcb_to_s3(self, pcb_id: str, content: bytes) -> str:
        """
        Save PCB file to S3
        """
        filename = f"{pcb_id}.kicad_pcb"
        s3_key = await self.s3_handler.upload_file(filename, content, "pcbs")
        return s3_key
    
    async def get_schematic_from_s3(self, s3_key: str) -> bytes:
        """
        Get schematic file from S3
        """
        return await self.s3_handler.get_file_content(s3_key)
    
    async def get_pcb_from_s3(self, s3_key: str) -> bytes:
        """
        Get PCB file from S3
        """
        return await self.s3_handler.get_file_content(s3_key) 