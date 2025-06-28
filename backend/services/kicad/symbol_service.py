import logging
from typing import Dict, Any, List
import tempfile
import os

from kiutils.symbol import SymbolLib
from services.kicad.base_service import BaseKiCadService

logger = logging.getLogger(__name__)

class SymbolService(BaseKiCadService):
    """
    Service for handling KiCad symbol library operations.
    """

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