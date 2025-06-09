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
                for comp in components:
                    await self._add_component_to_schematic(schematic, comp, db_session)
                
                # Calculate all pin positions after components are added
                pin_positions = []
                if hasattr(schematic, 'schematicSymbols'):
                    for symbol in schematic.schematicSymbols:
                        if hasattr(symbol, 'position'):
                            pin_distance = 3.81  # mm
                            x = symbol.position.X
                            y = symbol.position.Y
                            
                            # All resistors have 90° rotation (horizontal)
                            left_pin = (x - pin_distance, y)
                            right_pin = (x + pin_distance, y)
                            
                            pin_positions.append(left_pin)
                            pin_positions.append(right_pin)
                            
                            ref = "Unknown"
                            for prop in getattr(symbol, 'properties', []):
                                if prop.key == "Reference":
                                    ref = prop.value
                                    break
                            logger.info(f"Pre-calculated pins for {ref}: left=({left_pin[0]:.2f}, {left_pin[1]:.2f}), right=({right_pin[0]:.2f}, {right_pin[1]:.2f})")
                
                # Store pin positions in schematic for wire processing
                schematic._pin_positions = pin_positions
                
                # Process wires with pre-calculated pin positions
                wires = [obj for obj in canvas_data["objects"] if obj.get("type") == "wire"]
                logger.info(f"Found {len(wires)} wires")
                for wire in wires:
                    self._add_wire_to_schematic(schematic, wire)
                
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
            
            # Fix symbol IDs in the generated file
            with open(tmp_path, 'r', encoding='utf-8') as f:
                file_content = f.read()
            
            # Replace symbol IDs in lib_symbols to match component references
            import re
            # Find all lib_id references in components
            lib_ids = re.findall(r'\(lib_id "([^"]+)"\)', file_content)
            for lib_id in set(lib_ids):
                # Extract the symbol name part (e.g., "R" from "Device:R")
                if ':' in lib_id:
                    _, symbol_name = lib_id.split(':', 1)
                    # Replace (symbol "R" with (symbol "Device:R"
                    old_pattern = f'(symbol "{symbol_name}"'
                    new_pattern = f'(symbol "{lib_id}"'
                    if old_pattern in file_content:
                        file_content = file_content.replace(old_pattern, new_pattern, 1)
                        logger.info(f"Fixed symbol ID: '{symbol_name}' -> '{lib_id}'")
            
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
                        # Apply same 90-degree correction as during component creation
                        rotation_corrected = (rotation + 90) % 360
                        # Store with reference as additional key
                        ref = obj.get("reference", "")
                        # Round to avoid floating point issues
                        key = (round(x, 2), round(y, 2))
                        rotation_map[key] = rotation_corrected
                        logger.info(f"Rotation map: {ref} at {key} -> {rotation}° -> {rotation_corrected}° (corrected)")
            
            # Store rotation map in schematic for later use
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
                    start = wire['startPosition']
                    end = wire['endPosition']
                    wire_lines.append(f'  (wire (pts (xy {start["X"]} {start["Y"]}) (xy {end["X"]} {end["Y"]})))')
                
                # Insert wires before sheet_instances
                if '(sheet_instances' in file_content:
                    parts = file_content.split('(sheet_instances')
                    file_content = parts[0] + '\n'.join(wire_lines) + '\n\n  (sheet_instances' + parts[1]
                    logger.info(f"Inserted {len(wire_lines)} wire segments")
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
                # Map common component values to KiCad standard symbols
                if value.upper() == 'R':
                    symbol.libId = "Device:R"
                elif value.upper() == 'C':
                    symbol.libId = "Device:C"
                elif value.upper() == 'L':
                    symbol.libId = "Device:L"
                else:
                    symbol.libId = "Device:R"  # Default to resistor
            
            # Set position with rotation
            # KiCad expects (at x y angle) format, angle is required
            pixel_to_mm = 0.254
            x_pos = float(component.get("x", 0)) * pixel_to_mm
            y_pos = float(component.get("y", 0)) * pixel_to_mm
            rotation = float(component.get("rotation", 0))
            
            # Apply 90-degree correction for orientation difference between canvas and KiCad
            rotation_corrected = (rotation + 90) % 360
            
            # Create position with all three values
            symbol.position = Position(X=x_pos, Y=y_pos)
            
            # IMPORTANT: Set the angle/orientation on the symbol itself, not the position
            # This is what KiCad expects for symbol orientation
            if hasattr(symbol, 'angle'):
                symbol.angle = rotation_corrected
            elif hasattr(symbol, 'orientation'):
                symbol.orientation = rotation_corrected
            else:
                # Try to force the angle into the position string representation
                # This is a workaround if kiutils doesn't properly support angles
                logger.warning(f"Symbol class doesn't have angle/orientation attribute")
            
            logger.info(f"Component {component.get('reference', 'unknown')} at ({x_pos:.2f}, {y_pos:.2f}) rotation: {rotation}° -> {rotation_corrected}° (corrected)")
            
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
            
            # Create a temporary file to parse the symbol data
            with tempfile.NamedTemporaryFile(mode='w', suffix='.kicad_sym', delete=False) as tmp:
                # Check if symbol_data is already wrapped in library format
                if symbol_data.strip().startswith('(kicad_symbol_lib'):
                    tmp.write(symbol_data)
                else:
                    # Wrap the symbol data in a proper library format
                    tmp.write('(kicad_symbol_lib (version 20211014) (generator kiutils)\n')
                    tmp.write(symbol_data)
                    tmp.write('\n)')
                tmp_path = tmp.name
            
            try:
                # Parse the symbol from the temporary file
                lib = SymbolLib.from_file(tmp_path)
                
                if lib.symbols:
                    # Get the first symbol and ensure its ID matches what KiCad expects
                    symbol = lib.symbols[0]
                    original_id = getattr(symbol, 'id', 'NO_ID')
                    logger.info(f"Original symbol ID: '{original_id}', setting to: '{lib_id}'")
                    # KiCad expects the full lib_id (e.g., "Device:R")
                    symbol.id = lib_id
                    schematic.libSymbols.append(symbol)
                    logger.info(f"Added symbol definition for {lib_id}")
                else:
                    logger.warning(f"No symbols found in symbol_data for {lib_id}")
                    
            except Exception as e:
                logger.error(f"Failed to parse symbol data for {lib_id}: {e}")
                import traceback
                logger.error(f"Symbol parse traceback: {traceback.format_exc()}")
            finally:
                os.unlink(tmp_path)
            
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
            
            # Use pre-calculated pin positions from schematic
            pin_positions = getattr(schematic, '_pin_positions', [])
            logger.info(f"Using {len(pin_positions)} pre-calculated pin positions for wire snapping")
            
            # Helper function to snap point to nearest pin
            def snap_to_pin(x, y, threshold=15.0):  # Generous threshold for better snapping
                best_pin = None
                best_dist = float('inf')
                
                # Log the point we're trying to snap
                logger.info(f"    Attempting to snap wire point ({x:.4f}, {y:.4f})")
                
                for i, (px, py) in enumerate(pin_positions):
                    dist = ((x - px)**2 + (y - py)**2)**0.5
                    logger.info(f"      Distance to pin {i} at ({px:.4f}, {py:.4f}): {dist:.4f}mm")
                    if dist < threshold and dist < best_dist:
                        best_pin = (px, py)
                        best_dist = dist
                
                if best_pin:
                    logger.info(f"    ✓ Snapping to pin at ({best_pin[0]:.4f}, {best_pin[1]:.4f}) - distance was {best_dist:.4f}mm")
                    return best_pin[0], best_pin[1]
                else:
                    logger.info(f"    ✗ No pin within {threshold}mm - keeping original position")
                    return x, y
            
            # Create wire segments for each pair of points
            # Store as simple objects that will be serialized correctly
            logger.info(f"Processing wire with {len(points)} points")
            for i in range(len(points) - 1):
                start_x = float(points[i]['x']) * pixel_to_mm
                start_y = float(points[i]['y']) * pixel_to_mm
                end_x = float(points[i + 1]['x']) * pixel_to_mm
                end_y = float(points[i + 1]['y']) * pixel_to_mm
                
                logger.info(f"  Segment {i}: ({start_x:.2f}, {start_y:.2f}) -> ({end_x:.2f}, {end_y:.2f})")
                
                # Snap ALL wire endpoints to pins, not just first and last
                orig_start_x, orig_start_y = start_x, start_y
                start_x, start_y = snap_to_pin(start_x, start_y)
                if (orig_start_x, orig_start_y) != (start_x, start_y):
                    logger.info(f"    Start point snapped from ({orig_start_x:.2f}, {orig_start_y:.2f}) to ({start_x:.2f}, {start_y:.2f})")
                
                orig_end_x, orig_end_y = end_x, end_y
                end_x, end_y = snap_to_pin(end_x, end_y)
                if (orig_end_x, orig_end_y) != (end_x, end_y):
                    logger.info(f"    End point snapped from ({orig_end_x:.2f}, {orig_end_y:.2f}) to ({end_x:.2f}, {end_y:.2f})")
                
                logger.info(f"  Final segment: ({start_x:.2f}, {start_y:.2f}) -> ({end_x:.2f}, {end_y:.2f})")
                logger.info("  ---")
                
                wire_data = {
                    'startPosition': {
                        'X': start_x,
                        'Y': start_y
                    },
                    'endPosition': {
                        'X': end_x,
                        'Y': end_y
                    }
                }
                # Add to temporary wire list for post-processing
                if not hasattr(schematic, '_wire_data'):
                    schematic._wire_data = []
                schematic._wire_data.append(wire_data)
            
            logger.info(f"Added wire with {len(points)} points as {len(points)-1} segments")
            
        except Exception as e:
            logger.error(f"Error adding wire to schematic: {e}")
            import traceback
            logger.error(f"Wire traceback: {traceback.format_exc()}")
    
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
        try:
            from kiutils.items.schitems import Label
            from kiutils.items.common import Position
            import uuid
            
            # Convert pixel to mm
            pixel_to_mm = 0.254
            
            net_label = Label()
            net_label.uuid = str(uuid.uuid4())
            
            # Set text and position
            net_label.text = label.get('text', 'NET_LABEL')
            net_label.position = Position(
                X=float(label.get('x', 0)) * pixel_to_mm,
                Y=float(label.get('y', 0)) * pixel_to_mm
            )
            net_label.position.angle = float(label.get('rotation', 0))
            
            # Initialize labels list if not present
            if not hasattr(schematic, 'labels'):
                schematic.labels = []
            
            # Add label to schematic
            schematic.labels.append(net_label)
            
            logger.info(f"Added net label '{label.get('text', '')}' at ({label.get('x', 0)}, {label.get('y', 0)})")
            
        except Exception as e:
            logger.error(f"Error adding net label to schematic: {e}")
            import traceback
            logger.error(f"Net label traceback: {traceback.format_exc()}")
    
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