import logging
from typing import Dict, Any
import tempfile
import os

from kiutils.footprint import Footprint as KiFootprint
from services.kicad.base_service import BaseKiCadService

logger = logging.getLogger(__name__)

class FootprintService(BaseKiCadService):
    """
    Service for handling KiCad footprint file operations.
    """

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