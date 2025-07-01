import logging
import os
import asyncio
import hashlib
import uuid
from typing import List, Dict, Any, Optional
from pathlib import Path
import tempfile
import re
from kiutils.symbol import SymbolLib
from kiutils.footprint import Footprint as KiFootprint

from sqlalchemy.ext.asyncio import AsyncSession
from db.ops import ComponentOps, FootprintOps
from services.storage.s3_file_handler import S3FileHandler

logger = logging.getLogger(__name__)


class LibraryLoader:
    """
    Service for loading KiCad symbol and footprint libraries into the database
    """
    
    def __init__(self, db: AsyncSession):
        self.db = db
        self.s3_handler = S3FileHandler()  # No project_id for global libraries
    
    async def load_symbol_library_from_content(
        self,
        content: bytes,
        library_name: str
    ) -> int:
        """
        Load a KiCad symbol library from file content
        """
        try:
            # Write content to temporary file
            with tempfile.NamedTemporaryFile(mode='wb', suffix='.kicad_sym', delete=False) as tmp:
                tmp.write(content)
                tmp_path = tmp.name
            
            # Parse the symbol library
            lib = SymbolLib.from_file(tmp_path)
            
            loaded_count = 0
            
            for symbol in lib.symbols:
                try:
                    # Extract symbol data
                    symbol_data = self._extract_symbol_data(symbol, library_name)
                    
                    # Check if symbol already exists
                    existing = await ComponentOps.get_by_symbol_name(
                        self.db, 
                        symbol_data["symbol_name"],
                        library_name
                    )
                    
                    if existing:
                        # Update existing symbol
                        await ComponentOps.update(
                            self.db,
                            existing.id,
                            **symbol_data
                        )
                    else:
                        # Create new symbol
                        await ComponentOps.create(self.db, **symbol_data)
                    
                    loaded_count += 1
                    
                except Exception as e:
                    # Try to get symbol identifier for error logging
                    try:
                        symbol_data = self._extract_symbol_data(symbol, library_name)
                        symbol_id = symbol_data["symbol_name"]
                    except:
                        symbol_id = "Unknown"
                    logger.error(f"Error loading symbol {symbol_id}: {e}")
            
            # Clean up
            os.unlink(tmp_path)
            
            return loaded_count
            
        except Exception as e:
            logger.error(f"Error loading symbol library from content: {e}")
            raise
    
    async def load_footprint_from_content(
        self,
        content: bytes,
        footprint_name: str,
        library_name: str
    ) -> bool:
        """
        Load a single KiCad footprint from file content
        """
        try:
            # Write content to temporary file
            with tempfile.NamedTemporaryFile(mode='wb', suffix='.kicad_mod', delete=False) as tmp:
                tmp.write(content)
                tmp_path = tmp.name
            
            # Parse the footprint
            footprint = KiFootprint.from_file(tmp_path)
            
            # Extract footprint data
            fp_data = self._extract_footprint_data(footprint, library_name)
            
            # Check if footprint already exists
            existing = await FootprintOps.get_by_footprint_name(
                self.db,
                fp_data["footprint_name"],
                library_name
            )
            
            if existing:
                # Update existing footprint
                await FootprintOps.update(
                    self.db,
                    existing.id,
                    **fp_data
                )
            else:
                # Create new footprint
                await FootprintOps.create(self.db, **fp_data)
            
            # Clean up
            os.unlink(tmp_path)
            
            return True
            
        except Exception as e:
            logger.error(f"Error loading footprint from content: {e}")
            return False
    
    def _extract_symbol_data(self, symbol: Any, library_name: str) -> Dict[str, Any]:
        """
        Extract symbol data for database storage
        """
        # Get properties
        properties = {}
        reference_prefix = "U"
        name = "Unknown"
        description = ""
        datasheet = ""
        
        # Check if symbol has properties attribute and extract basic info
        if hasattr(symbol, 'properties') and symbol.properties:
            for prop in symbol.properties:
                if hasattr(prop, 'key') and hasattr(prop, 'value'):
                    properties[prop.key] = prop.value
                    
                    if prop.key == "Reference":
                        # Extract reference prefix (R, C, U, etc.)
                        ref_value = prop.value.strip('"')
                        reference_prefix = ''.join(c for c in ref_value if c.isalpha())
                    elif prop.key == "Value":
                        name = prop.value.strip('"')
                    elif prop.key == "Description":
                        description = prop.value.strip('"')
                    elif prop.key == "Datasheet":
                        datasheet = prop.value.strip('"')
        
        # Get symbol identifier - try multiple possible attributes
        symbol_id = getattr(symbol, 'id', None) or getattr(symbol, 'libName', None) or getattr(symbol, 'entryName', None)
        
        # If no symbol ID exists, generate one based on the component name and library
        if not symbol_id:
            # Create a meaningful ID using library name and component name
            base_name = name if name != "Unknown" else reference_prefix
            # Clean the name for use in ID (remove special characters, spaces)
            clean_name = ''.join(c for c in base_name if c.isalnum() or c in '-_')
            clean_library = ''.join(c for c in library_name if c.isalnum() or c in '-_')
            
            # Create a short hash to ensure uniqueness
            content_hash = hashlib.md5(f"{library_name}:{name}:{reference_prefix}:{description}".encode()).hexdigest()[:8]
            
            # Generate the symbol ID
            symbol_id = f"{clean_library}_{clean_name}_{content_hash}"
            
            logger.info(f"Generated symbol ID '{symbol_id}' for symbol in library '{library_name}'")
        
        # Use the symbol_id as the name if we still don't have a proper name
        if name == "Unknown":
            name = symbol_id
        
        # Determine component type
        component_type = self._determine_component_type(reference_prefix, name)
        
        # Extract tags from description
        tags = self._extract_tags(description)
        
        # Get symbol data as raw text (the way KiCad stores it)
        try:
            # If the symbol has a to_sexpr method, use it but verify completeness
            if hasattr(symbol, 'to_sexpr'):
                symbol_data = symbol.to_sexpr()
                
                # Verify the symbol data is complete by checking parentheses balance
                open_count = symbol_data.count('(')
                close_count = symbol_data.count(')')
                
                if open_count != close_count:
                    logger.warning(f"Symbol {symbol_id} has unbalanced parentheses ({open_count} open, {close_count} close), trying alternate extraction")
                    # Fall back to manual extraction
                    symbol_data = self._manually_extract_symbol_data(symbol)
            else:
                # No to_sexpr method, use manual extraction
                symbol_data = self._manually_extract_symbol_data(symbol)
                
        except Exception as e:
            logger.warning(f"Could not convert symbol to sexpr: {e}")
            symbol_data = str(symbol)
        
        return {
            "name": name,
            "description": description,
            "symbol_name": symbol_id,
            "reference_prefix": reference_prefix,
            "library_name": library_name,
            "symbol_data": symbol_data,  # Store raw KiCad data as text
            "properties": properties,
            "datasheet_url": datasheet if datasheet and datasheet != "~" else None,
            "tags": tags,
            "component_type": component_type,
            "is_active": True,
            "is_verified": False
        }
    
    def _extract_footprint_data(self, footprint: Any, library_name: str) -> Dict[str, Any]:
        """
        Extract footprint data for database storage
        """
        # Calculate dimensions
        min_x = float('inf')
        min_y = float('inf')
        max_x = float('-inf')
        max_y = float('-inf')
        
        pad_count = len(footprint.pads)
        
        for pad in footprint.pads:
            min_x = min(min_x, pad.position.X - pad.size.X/2)
            min_y = min(min_y, pad.position.Y - pad.size.Y/2)
            max_x = max(max_x, pad.position.X + pad.size.X/2)
            max_y = max(max_y, pad.position.Y + pad.size.Y/2)
        
        width = max_x - min_x if min_x != float('inf') else 0
        height = max_y - min_y if min_y != float('inf') else 0
        
        # Determine footprint type
        footprint_type = "smd"
        for pad in footprint.pads:
            if pad.type == "thru_hole":
                footprint_type = "through_hole"
                break
        
        # Extract package type from name
        package_type = self._extract_package_type(footprint.name)
        
        # Extract tags
        tags = footprint.tags.split() if footprint.tags else []
        
        return {
            "name": footprint.name,
            "description": footprint.description or "",
            "footprint_name": footprint.name,
            "library_name": library_name,
            "footprint_data": footprint.to_sexpr(),  # Store raw KiCad data
            "properties": {
                "attributes": footprint.attributes,
                "layer": footprint.layer
            },
            "width": width,
            "height": height,
            "pad_count": pad_count,
            "tags": tags,
            "footprint_type": footprint_type,
            "package_type": package_type,
            "is_active": True,
            "is_verified": False
        }
    
    def _determine_component_type(self, reference_prefix: str, name: str) -> str:
        """
        Determine component type based on reference prefix and name
        """
        prefix_map = {
            "R": "basic",
            "C": "basic",
            "L": "basic",
            "D": "basic",
            "Q": "basic",
            "U": "ic",
            "IC": "ic",
            "J": "connector",
            "P": "connector",
            "K": "connector",
            "SW": "switch",
            "S": "switch",
            "F": "power",
            "PS": "power",
            "T": "transformer",
            "Y": "crystal",
            "X": "crystal"
        }
        
        return prefix_map.get(reference_prefix.upper(), "basic")
    
    def _extract_package_type(self, footprint_name: str) -> Optional[str]:
        """
        Extract package type from footprint name
        """
        # Common package patterns
        packages = [
            "QFP", "QFN", "SOIC", "SOP", "SSOP", "TSSOP", "DIP", "PDIP",
            "BGA", "LGA", "PGA", "TO", "SOT", "SC", "SOD", "MELF",
            "0201", "0402", "0603", "0805", "1206", "1210", "2010", "2512"
        ]
        
        name_upper = footprint_name.upper()
        for package in packages:
            if package in name_upper:
                return package
        
        return None
    
    def _extract_tags(self, description: str) -> List[str]:
        """
        Extract tags from description
        """
        # Simple tag extraction - split by common delimiters
        import re
        words = re.findall(r'\w+', description.lower())
        
        # Filter common words and keep meaningful tags
        stop_words = {'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for'}
        tags = [w for w in words if len(w) > 2 and w not in stop_words]
        
        return tags[:10]  # Limit to 10 tags
    
    def _manually_extract_symbol_data(self, symbol: Any) -> str:
        """
        Manually extract complete symbol data including all sub-units
        """
        try:
            # Build the symbol definition manually
            lines = []
            
            # Get symbol ID
            symbol_id = getattr(symbol, 'id', None) or getattr(symbol, 'libName', None) or getattr(symbol, 'entryName', None) or "Unknown"
            
            # Start main symbol
            lines.append(f'(symbol "{symbol_id}"')
            
            # Add pin numbers/names settings if present
            if hasattr(symbol, 'pinNumbers'):
                lines.append(f'  (pin_numbers hide)')
            if hasattr(symbol, 'pinNames'):
                lines.append(f'  (pin_names (offset {getattr(symbol.pinNames, "offset", 0)}))')
            
            # Add flags
            lines.append(f'  (in_bom {"yes" if getattr(symbol, "inBom", True) else "no"})')
            lines.append(f'  (on_board {"yes" if getattr(symbol, "onBoard", True) else "no"})')
            
            # Add properties
            if hasattr(symbol, 'properties') and symbol.properties:
                for i, prop in enumerate(symbol.properties):
                    if hasattr(prop, 'key') and hasattr(prop, 'value'):
                        lines.append(f'  (property "{prop.key}" "{prop.value}" (id {i}) (at 0 0 0)')
                        lines.append(f'    (effects (font (size 1.27 1.27))))')
            
            # Add symbol units (sub-symbols)
            if hasattr(symbol, 'symbols'):
                for sub_symbol in symbol.symbols:
                    # Recursively extract sub-symbol
                    sub_lines = self._extract_sub_symbol(sub_symbol, indent=1)
                    lines.extend(sub_lines)
            
            # Close main symbol
            lines.append(')')
            
            return '\n'.join(lines)
            
        except Exception as e:
            logger.error(f"Error manually extracting symbol data: {e}")
            # Fall back to string representation
            return str(symbol)
    
    def _extract_sub_symbol(self, sub_symbol: Any, indent: int = 0) -> List[str]:
        """
        Extract a sub-symbol (like R_0_1, R_1_1) with proper indentation
        """
        lines = []
        indent_str = '  ' * indent
        
        try:
            # Get sub-symbol ID
            sub_id = getattr(sub_symbol, 'id', 'Unknown')
            lines.append(f'{indent_str}  (symbol "{sub_id}"')
            
            # Add graphical items
            if hasattr(sub_symbol, 'rectangles'):
                for rect in sub_symbol.rectangles:
                    lines.append(f'{indent_str}    (rectangle (start {rect.start.X} {rect.start.Y}) (end {rect.end.X} {rect.end.Y})')
                    lines.append(f'{indent_str}      (stroke (width 0.254) (type default))')
                    lines.append(f'{indent_str}      (fill (type none))')
                    lines.append(f'{indent_str}    )')
            
            if hasattr(sub_symbol, 'polylines'):
                for poly in sub_symbol.polylines:
                    pts_str = ' '.join([f'(xy {pt.X} {pt.Y})' for pt in poly.points])
                    lines.append(f'{indent_str}    (polyline')
                    lines.append(f'{indent_str}      (pts {pts_str})')
                    lines.append(f'{indent_str}      (stroke (width 0) (type default))')
                    lines.append(f'{indent_str}      (fill (type none))')
                    lines.append(f'{indent_str}    )')
            
            if hasattr(sub_symbol, 'circles'):
                for circle in sub_symbol.circles:
                    lines.append(f'{indent_str}    (circle (center {circle.center.X} {circle.center.Y}) (radius {circle.radius})')
                    lines.append(f'{indent_str}      (stroke (width 0.254) (type default))')
                    lines.append(f'{indent_str}      (fill (type none))')
                    lines.append(f'{indent_str}    )')
            
            # Add pins
            if hasattr(sub_symbol, 'pins'):
                for pin in sub_symbol.pins:
                    pin_type = getattr(pin, 'electricalType', 'passive')
                    pin_style = getattr(pin, 'graphicStyle', 'line')
                    lines.append(f'{indent_str}    (pin {pin_type} {pin_style} (at {pin.position.X} {pin.position.Y} {getattr(pin, "angle", 0)}) (length {pin.length})')
                    lines.append(f'{indent_str}      (name "{pin.name}" (effects (font (size 1.27 1.27))))')
                    lines.append(f'{indent_str}      (number "{pin.number}" (effects (font (size 1.27 1.27))))')
                    lines.append(f'{indent_str}    )')
            
            # Close sub-symbol
            lines.append(f'{indent_str}  )')
            
        except Exception as e:
            logger.error(f"Error extracting sub-symbol: {e}")
            lines = [f'{indent_str}  (symbol "error")']
        
        return lines 