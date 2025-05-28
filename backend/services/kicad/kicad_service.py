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
            
            # Read file content
            with open(tmp_path, 'rb') as f:
                content = f.read()
            
            return content
            
        except Exception as e:
            logger.error(f"Error creating schematic: {e}")
            raise
        finally:
            # Clean up temp file
            if 'tmp_path' in locals():
                os.unlink(tmp_path)
    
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