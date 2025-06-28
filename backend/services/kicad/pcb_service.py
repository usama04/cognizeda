import logging
from typing import Dict, Any
import tempfile
import os

from kiutils.board import Board as KiBoard
from services.kicad.base_service import BaseKiCadService

logger = logging.getLogger(__name__)

class PCBService(BaseKiCadService):
    """
    Service for handling KiCad PCB file operations.
    """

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

    async def save_pcb_to_s3(self, pcb_id: str, content: bytes) -> str:
        """
        Save PCB file to S3
        """
        filename = f"{pcb_id}.kicad_pcb"
        s3_key = await self.s3_handler.upload_file(filename, content, "pcbs")
        return s3_key

    async def get_pcb_from_s3(self, s3_key: str) -> bytes:
        """
        Get PCB file from S3
        """
        return await self.s3_handler.get_file_content(s3_key) 