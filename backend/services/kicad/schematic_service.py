import logging
from typing import Optional, Dict, Any, List
import json
import tempfile
import os
import re

from kiutils.schematic import Schematic as KiSchematic
from services.kicad.base_service import BaseKiCadService
from services.kicad.symbol_data_fetcher import SymbolDataFetcher
from db.models import Component
import uuid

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
        db_session=None
    ) -> bytes:
        try:
            # 1. Prepare data from canvas
            components = [obj for obj in canvas_data.get("objects", []) if obj.get("type") == "component"]
            wires = [obj for obj in canvas_data.get("objects", []) if obj.get("type") == "wire"]
            net_labels = [obj for obj in canvas_data.get("objects", []) if obj.get("type") == "net_label"]
            # We can add other types (junctions, text, etc.) here as needed.

            # 2. Pre-fetch symbol data for all components
            if db_session:
                component_ids = [comp.get('componentId') for comp in components if comp.get('componentId')]
                logger.info(f"Pre-fetching symbol data for {len(component_ids)} components")
                symbol_data_map = await SymbolDataFetcher.fetch_symbol_data_batch(component_ids, db_session)
                for comp in components:
                    comp_id = comp.get('componentId')
                    if comp_id and comp_id in symbol_data_map:
                        # Ensure componentData is a dict (initialize if missing or null)
                        comp_data = comp.get('componentData')
                        if not isinstance(comp_data, dict):
                            comp['componentData'] = {}
                        # Store both raw and parsed pin data
                        comp['componentData']['symbol_data'] = symbol_data_map[comp_id]["raw"]
                        comp['componentData']['pins'] = symbol_data_map[comp_id]["pins"]

            # 3. Build the .kicad_sch string piece by piece
            output = []

            # Header
            output.append(f'(kicad_sch (version 20230121) (generator "CognizEDA2-Manual")')
            output.append(f'  (uuid {uuid.uuid4()})')
            output.append(f'  (paper "{page_size}")')
            output.append('')

            # Library Symbols Section
            output.append('  (lib_symbols')
            seen_lib_ids = set()
            
            # First pass: collect all components and identify extended symbols
            regular_symbols = []
            extended_symbols_needing_parents = []
            
            for comp in components:
                comp_data = comp.get("componentData") or {}
                lib_name = comp_data.get("library_name", "Unknown")
                symbol_name = comp_data.get("symbol_name", comp_data.get("name", "Unknown"))
                lib_id = f"{lib_name}:{symbol_name}"
                
                if lib_id not in seen_lib_ids and comp_data.get("symbol_data"):
                    symbol_data = comp_data["symbol_data"]
                    
                    # Check if this is an extended symbol
                    if '(extends "' in symbol_data:
                        # Extract parent name from (extends "parent_name")
                        extends_match = re.search(r'\(extends\s+"([^"]+)"\)', symbol_data)
                        if extends_match:
                            parent_name = extends_match.group(1)
                            parent_lib_id = f"{lib_name}:{parent_name}"
                            extended_symbols_needing_parents.append((lib_id, parent_lib_id, parent_name, symbol_data))
                    else:
                        # Regular symbol - add immediately
                        regular_symbols.append((lib_id, symbol_data))
            
            # Add regular symbols first
            for lib_id, symbol_data in regular_symbols:
                seen_lib_ids.add(lib_id)
                symbol_def = self._extract_symbol_definition(symbol_data, lib_id)
                if symbol_def and symbol_def != "EXTENDED_SYMBOL_PLACEHOLDER":
                    logger.info(f"Successfully extracted symbol definition for {lib_id}")
                    logger.info(f"Symbol definition length: {len(symbol_def)} chars, {len(symbol_def.split())} lines")
                    # Add the symbol definition with proper indentation
                    # Split by lines and add base indentation while preserving relative indentation
                    lines = symbol_def.strip().split('\n')
                    logger.info(f"Split into {len(lines)} lines")
                    for i, line in enumerate(lines):
                        # Add 4 spaces base indentation to each line
                        output.append(f'    {line}')
                        if i < 5:  # Log first 5 lines for debugging
                            logger.info(f"  Added line {i}: {line[:50]}...")
                else:
                    logger.error(f"Failed to extract symbol definition for {lib_id}")
                    logger.error(f"Symbol data preview: {symbol_data[:200]}...")
            
            # Process extended symbols by expanding them instead of using extends syntax
            for lib_id, parent_lib_id, parent_name, symbol_data in extended_symbols_needing_parents:
                if lib_id not in seen_lib_ids and db_session:
                    seen_lib_ids.add(lib_id)
                    logger.info(f"Expanding extended symbol {lib_id}")
                    
                    # Expand the extended symbol into a full definition
                    expanded_symbol_def = await self._expand_extended_symbol(symbol_data, lib_id, db_session)
                    
                    if expanded_symbol_def:
                        logger.info(f"Successfully expanded extended symbol {lib_id}")
                        logger.info(f"Expanded definition length: {len(expanded_symbol_def)} chars")
                        # Add indentation to each line of the expanded symbol definition
                        for line in expanded_symbol_def.strip().split('\n'):
                            output.append(f'    {line}')
                    else:
                        logger.error(f"Failed to expand extended symbol {lib_id}")
                        logger.error(f"Symbol data preview: {symbol_data[:200]}...")
            
            output.append('  )')
            output.append('')

            # Symbol Instances, Properties, and other elements
            pixel_to_mm = 0.254

            for comp in components:
                comp_data = comp.get("componentData") or {}
                lib_name = comp_data.get("library_name", "Unknown")
                symbol_name = comp_data.get("symbol_name", comp_data.get("name", "Unknown"))
                lib_id = f"{lib_name}:{symbol_name}"

                x = float(comp.get("x", 0)) * pixel_to_mm
                y = float(comp.get("y", 0)) * pixel_to_mm
                rotation = float(comp.get("rotation", 0))
                mirror_state = comp.get("mirror", "not_mirrored")

                # Build the symbol instance line with optional mirror parameter
                symbol_line = f'  (symbol (lib_id "{lib_id}") (at {x:.4f} {y:.4f} {rotation}) (unit 1)'
                
                # Add mirror parameter if component is mirrored
                if mirror_state == "mirrored_x":
                    symbol_line += ' (mirror x)'
                elif mirror_state == "mirrored_y":
                    symbol_line += ' (mirror y)'
                elif mirror_state == "mirrored_xy":
                    symbol_line += ' (mirror x) (mirror y)'
                
                # Don't close the symbol line yet - properties will be nested inside
                output.append(symbol_line)
                output.append(f'    (in_bom yes) (on_board yes)')
                output.append(f'    (uuid {comp.get("uuid", str(uuid.uuid4()))})')
                # Properties are nested inside the symbol instance
                output.append(f'    (property "Reference" "{comp.get("reference", "U?")}" (at {x:.4f} {y-2.54:.4f} {rotation}))')
                output.append(f'    (property "Value" "{comp.get("value", "")}" (at {x:.4f} {y+2.54:.4f} {rotation}))')
                output.append(f'    (property "Footprint" "" (at {x:.4f} {y+5.08:.4f} {rotation}) (effects (font (size 1.27 1.27)) hide))')
                output.append(f'    (property "Datasheet" "" (at {x:.4f} {y+7.62:.4f} {rotation}) (effects (font (size 1.27 1.27)) hide))')
                output.append('  )')  # Close the symbol instance
                output.append('')


            # Helper to find the closest pin to a point
            def find_closest_pin(point, components):
                closest_pin_info = None
                min_dist = float('inf')
                
                for comp in components:
                    comp_pos = { "x": comp.get("x", 0), "y": comp.get("y", 0) }
                    pins = (comp.get("componentData") or {}).get("pins", [])
                    
                    for pin in pins:
                        # Pin position is relative to symbol origin, convert to absolute
                        pin_pos = pin.get("position") or {}
                        abs_pin_x = comp_pos['x'] + pin_pos.get('x', 0) * 10 # Scale KiCad units to canvas units
                        abs_pin_y = comp_pos['y'] - pin_pos.get('y', 0) * 10 # Invert Y and scale
                        
                        dist = ((point['x'] - abs_pin_x)**2 + (point['y'] - abs_pin_y)**2)**0.5
                        if dist < min_dist and dist < 20: # 20px snap radius
                            min_dist = dist
                            closest_pin_info = {
                                "x": abs_pin_x,
                                "y": abs_pin_y
                            }
                return closest_pin_info

            for wire in wires:
                points = wire.get("points", [])
                if len(points) >= 2:
                    # Snap start and end points of the wire to the nearest pin
                    start_point = points[0]
                    end_point = points[-1]
                    
                    snapped_start = find_closest_pin(start_point, components)
                    if snapped_start:
                        points[0] = snapped_start
                        
                    snapped_end = find_closest_pin(end_point, components)
                    if snapped_end:
                        points[-1] = snapped_end

                    for i in range(len(points) - 1):
                        p1 = points[i]
                        p2 = points[i+1]
                        x1 = float(p1.get('x', 0)) * pixel_to_mm
                        y1 = float(p1.get('y', 0)) * pixel_to_mm
                        x2 = float(p2.get('x', 0)) * pixel_to_mm
                        y2 = float(p2.get('y', 0)) * pixel_to_mm
                        
                        output.append(f'  (wire (pts (xy {x1:.4f} {y1:.4f}) (xy {x2:.4f} {y2:.4f}))')
                        output.append(f'    (stroke (width 0) (type default))')
                        output.append(f'    (uuid {wire.get("uuid", str(uuid.uuid4()))})')
                        output.append('  )')

            for label in net_labels:
                x = float(label.get('x', 0)) * pixel_to_mm
                y = float(label.get('y', 0)) * pixel_to_mm
                rotation = float(label.get('rotation', 0))
                text = label.get('text', 'N_')
                
                output.append(f'  (global_label "{text}" (shape input) (at {x:.4f} {y:.4f} {rotation})')
                output.append(f'    (effects (font (size 1.27 1.27)))')
                output.append(f'    (uuid {label.get("uuid", str(uuid.uuid4()))})')
                output.append('  )')


            # Footer
            output.append('')
            output.append('  (symbol_instances)')
            output.append('  (sheet_instances')
            output.append('    (path "/" (page "1"))')
            output.append('  )')
            output.append(')')

            final_content = "\n".join(output)
            
            # Verify the generated file
            symbol_patterns = re.findall(r'\(symbol\s+"([^"]+)"', final_content)
            extends_patterns = re.findall(r'\(extends\s+"([^"]+)"\)', final_content)
            logger.info(f"Generated schematic with symbols: {symbol_patterns}")
            if extends_patterns:
                logger.warning(f"Found extends patterns (should be none with new expansion): {extends_patterns}")
            
            logger.info("Successfully generated KiCad schematic using programmatic string construction.")
            logger.info(f"Final file size: {len(final_content)} bytes")
            # Log first 25 lines for debugging
            logger.info("Generated file preview (first 25 lines):")
            for i, line in enumerate(final_content.split('\n')[:25], 1):
                logger.info(f"  Line {i:2d}: {line}")


            return final_content.encode('utf-8')

        except Exception as e:
            logger.error(f"Error creating schematic from canvas with new method: {e}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            raise

    def _extract_symbol_definition(self, symbol_data: str, lib_id: str) -> Optional[str]:
        """
        Extracts the core symbol definition from the raw .kicad_sym data.
        It removes the outer (kicad_symbol_lib ...) wrapper and updates the symbol name.
        For extended symbols, this now expands them into full definitions instead of using extends syntax.
        """
        try:
            logger.info(f"Extracting symbol definition for {lib_id}")
            logger.info(f"Symbol data starts with: {symbol_data[:100]}...")
            
            # Check if this is an extended symbol (simpler format)
            if '(extends "' in symbol_data:
                logger.info(f"Detected extended symbol format for {lib_id} - will expand into full definition")
                # For extended symbols, we need to return None here and let the caller handle expansion
                # This signals that this symbol needs to be processed with its parent
                return "EXTENDED_SYMBOL_PLACEHOLDER"
                
                # Fallback - use original method
                if content_after_header.startswith('(symbol'):
                    symbol_def = re.sub(r'\(symbol\s+"[^"]+"', f'(symbol "{lib_id}"', content_after_header, 1)
                    logger.info(f"Using direct extended symbol: {symbol_def[:100]}...")
                    return symbol_def
            
            # Handle regular symbols with kicad_symbol_lib wrapper
            lib_match = re.search(r'\(kicad_symbol_lib\s+[^\)]+\)(.*)\s*\)\s*$', symbol_data, re.DOTALL)
            if not lib_match:
                # Fallback for data that might not have the wrapper
                content_after_header = symbol_data
            else:
                content_after_header = lib_match.group(1).strip()
        
            # Now, find the main symbol definition within the library
            # It should be the first top-level S-expression starting with '(symbol'
            symbol_match = re.search(r'\(symbol\s', content_after_header)
            if not symbol_match:
                logger.warning(f"No '(symbol ...)' found in symbol data for {lib_id}")
                # If no wrapper and it starts with symbol, use it directly
                if content_after_header.strip().startswith('(symbol'):
                    symbol_def = content_after_header.strip()
                    symbol_def = re.sub(r'\(symbol\s+"[^"]+"', f'(symbol "{lib_id}"', symbol_def, 1)
                    return symbol_def
                return None

            start_index = symbol_match.start()
            
            # We need to find the matching closing parenthesis for this symbol
            open_parens = 0
            for i, char in enumerate(content_after_header[start_index:]):
                if char == '(':
                    open_parens += 1
                elif char == ')':
                    open_parens -= 1
                    if open_parens == 0:
                        end_index = start_index + i + 1
                        
                        # Extract the symbol definition
                        symbol_def = content_after_header[start_index:end_index]
                        
                        # Replace the existing lib_id with the correct one
                        # The symbol might be named "part-0" or something generic inside the file
                        symbol_def = re.sub(r'\(symbol\s+"[^"]+"', f'(symbol "{lib_id}"', symbol_def, 1)

                        return symbol_def

            logger.error(f"Could not find matching closing parenthesis for symbol definition in {lib_id}")
            return None
        
        except Exception as e:
            logger.error(f"Error extracting symbol definition: {e}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            return None

    async def _expand_extended_symbol(self, extended_symbol_data: str, lib_id: str, db_session) -> Optional[str]:
        """
        Expand an extended symbol into a complete symbol definition by merging with its parent.
        """
        try:
            logger.info(f"Expanding extended symbol {lib_id}")
            
            # Extract parent name from extends declaration
            extends_match = re.search(r'\(extends\s+"([^"]+)"\)', extended_symbol_data)
            if not extends_match:
                logger.error(f"No extends declaration found in {lib_id}")
                return None
                
            parent_name = extends_match.group(1)
            logger.info(f"Extended symbol {lib_id} extends {parent_name}")
            
            # Get parent component from database
            from sqlalchemy import select
            stmt = select(Component).where(Component.name == parent_name)
            result = await db_session.execute(stmt)
            parent_component = result.scalar_one_or_none()
            
            if not parent_component or not parent_component.symbol_data:
                logger.error(f"Parent component {parent_name} not found or has no symbol_data")
                return None
            
            # Extract parent symbol definition
            parent_lib_id = f"{parent_component.library_name}:{parent_component.name}"
            parent_symbol_def = self._extract_symbol_definition(parent_component.symbol_data, parent_lib_id)
            
            if not parent_symbol_def or parent_symbol_def == "EXTENDED_SYMBOL_PLACEHOLDER":
                logger.error(f"Failed to extract parent symbol definition for {parent_name}")
                return None
            
            # Parse the extended symbol's overrides
            extended_overrides = self._parse_symbol_overrides(extended_symbol_data)
            
            # Merge parent definition with child overrides
            expanded_symbol = self._merge_symbol_definitions(parent_symbol_def, extended_overrides, lib_id)
            
            logger.info(f"Successfully expanded {lib_id} into {len(expanded_symbol)} character definition")
            return expanded_symbol
            
        except Exception as e:
            logger.error(f"Error expanding extended symbol {lib_id}: {e}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            return None
    
    def _parse_symbol_overrides(self, extended_symbol_data: str) -> dict:
        """
        Parse the properties and elements that the extended symbol overrides.
        """
        overrides = {}
        
        # Extract property overrides
        property_matches = re.findall(r'\(property\s+"([^"]+)"\s+"([^"]*)"[^)]*\)', extended_symbol_data)
        for prop_name, prop_value in property_matches:
            overrides[f"property_{prop_name}"] = prop_value
            
        logger.info(f"Found overrides: {overrides}")
        return overrides
    
    def _merge_symbol_definitions(self, parent_def: str, overrides: dict, new_lib_id: str) -> str:
        """
        Merge parent symbol definition with child overrides to create expanded symbol.
        """
        # Start with parent definition
        merged_def = parent_def
        
        # Update the symbol name to the new lib_id
        merged_def = re.sub(r'\(symbol\s+"[^"]+"', f'(symbol "{new_lib_id}"', merged_def, 1)
        
        # Extract the new symbol name (without library prefix) for unit names
        new_symbol_name = new_lib_id.split(':')[-1] if ':' in new_lib_id else new_lib_id
        
        # Update internal unit/symbol names to match the new symbol name
        # Pattern: (symbol "1N4001_0_1" -> (symbol "1N4002_0_1"
        # First, find all internal symbol definitions
        internal_symbol_pattern = r'\(symbol\s+"([^"]+_\d+_\d+)"'
        internal_symbols = re.findall(internal_symbol_pattern, merged_def)
        
        for internal_symbol in internal_symbols:
            # Replace the prefix with the new symbol name
            # e.g., "1N4001_0_1" -> "1N4002_0_1"
            parts = internal_symbol.split('_')
            if len(parts) >= 3:  # Should be like ["1N4001", "0", "1"]
                new_internal_name = f"{new_symbol_name}_{parts[-2]}_{parts[-1]}"
                merged_def = merged_def.replace(f'(symbol "{internal_symbol}"', f'(symbol "{new_internal_name}"')
                logger.info(f"Updated internal symbol name: {internal_symbol} -> {new_internal_name}")
        
        # Apply property overrides
        for override_key, override_value in overrides.items():
            if override_key.startswith("property_"):
                prop_name = override_key[9:]  # Remove "property_" prefix
                # Replace the property value in the merged definition
                pattern = rf'\(property\s+"{re.escape(prop_name)}"\s+"[^"]*"'
                replacement = f'(property "{prop_name}" "{override_value}"'
                merged_def = re.sub(pattern, replacement, merged_def)
                logger.info(f"Replaced {prop_name} property with value: {override_value}")
        
        return merged_def

    
    async def save_schematic_to_s3(self, schematic_id: str, content: bytes) -> str:
        file_name = f"{schematic_id}.kicad_sch"
        s3_key = await self.s3_handler.upload_file(file_name, content, file_type="schematics")
        return s3_key

    async def get_schematic_from_s3(self, s3_key: str) -> bytes:
        return await self.s3_handler.get_file_content(s3_key)