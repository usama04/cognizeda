# CognizEDA Development Notes

Technical implementation details and session history.

## Current Implementation Status

### ✅ Working Features
- Multi-file project architecture with navigation panel
- Component library modal with search/filtering  
- Schematic creation and management
- Professional drawing tools (wire, component, selection)
- Component symbol rendering (IEEE standards)
- Pin-to-wire snapping with visual feedback
- Grid system with toolbar toggle
- Properties panel for editing
- Pan/zoom canvas navigation
- KiCad schematic export with embedded symbols (Fixed June 2025)
- Sequential component numbering (R1, R2, U1, U2)
- Wire selection and individual point editing
- Delete button for schematics in project panel
- **Symbol Editor (Fully Functional - June 2025)**
  - Create new symbols with drawing tools
  - Load and edit existing KiCad symbols
  - Save symbols to S3 as .kicad_sym files
  - Bidirectional KiCad format conversion
  - Pin placement with electrical properties
  - Symbol library management

### ❌ Known Issues
- **Wire Connection to Custom Symbols** (June 2025)
  - Wire terminals not properly aligning with custom symbol pins
  - Pin position calculations need adjustment for custom symbols
  - Standard symbols (R, C, GND) connect correctly

## Technical Implementation Details

### Canvas Architecture
- **Konva.js** 2D rendering with layered approach
- **Zustand Store** for state management
- **Tool System**: SELECT, WIRE, COMPONENT, TEXT, RECTANGLE, CIRCLE, NET_LABEL
- **Object Types**: Components stored with type, position, rotation, properties
- **Grid Snapping**: 10-unit grid with toggle control

### Component Symbol System
```typescript
// Current hardcoded approach (working)
const hardcodedSymbols = {
  'R': resistorSymbol,    // Zigzag
  'C': capacitorSymbol,   // Parallel plates
  'D': diodeSymbol        // Triangle with bar
}

// Parser approach (failing)
// kicadSymbolParser.ts attempts to parse symbol_data
// Returns null for all symbols, causing fallback to rectangles
```

### API Integration Patterns
```typescript
// Canvas to KiCad conversion
PUT /api/v1/schematics/{schematic_id}/canvas
Body: { objects: CanvasObject[], metadata: {...} }

// Component search with debouncing
GET /api/v1/components/search?search=term&library_name=Device
```

### State Management Structure
```typescript
interface CanvasStore {
  // Drawing state
  mode: 'SELECT' | 'WIRE' | 'COMPONENT' | ...
  selectedTool: string
  
  // Objects
  objects: CanvasObject[]
  selectedIds: string[]
  
  // Grid/zoom
  gridVisible: boolean
  zoomLevel: number
}
```

## Recent Fixes

### Custom Symbol Wire Connection Fix (August 2025)
**Problem**: Wires were not connecting to the pins of custom-created symbols in the exported KiCad schematic. The backend was not correctly calculating the absolute pin positions for these symbols during schematic generation.
**Solution**:
- **Enhanced Symbol Pin Parsing**: The `SymbolDataFetcher` service was updated to parse `.kicad_sym` files and extract detailed pin data (number, name, and relative position) for all components.
- **Pin-Aware Wire Snapping**: The `SchematicService` was refactored to use this parsed pin data. It now calculates the absolute position of each pin on the schematic by combining the component's placement with the pin's relative coordinates from the symbol definition.
- **Reliable Connections**: A `find_closest_pin` helper function was added to the schematic generation process to snap wire endpoints directly to the calculated absolute pin locations, ensuring correct connections for both standard and custom symbols.

### Schematic Generation Overhaul (July 2025)
**Problem**: The `kiutils` library was consistently producing corrupted `.kicad_sch` files, leading to parsing errors in KiCad. The primary issue was the separation of symbol instances from their properties and incorrect `lib_symbols` formatting. Previous attempts to patch the output with complex regex were brittle and failing.
**Solution**:
- **Abandoned `kiutils` for Schematic Generation**: The entire schematic generation process in `SchematicService` was refactored to abandon the `kiutils` library.
- **Programmatic String Construction**: The `.kicad_sch` file is now built programmatically as a string, S-expression by S-expression. This provides full control over the output format, ensuring correctness and compliance with the KiCad specification.
- **Correct Symbol and Property Structure**: The new implementation generates a single, clean `(lib_symbols)` section and correctly nests all `(property ...)` definitions within their parent `(symbol ...)` instances.
- **Code Simplification**: This refactoring allowed for the removal of numerous complex, regex-based helper functions (e.g., `_fix_kiutils_lib_symbols`, `_fix_symbol_parentheses`, etc.) and obsolete helper methods. The `SchematicService` is now significantly simpler and more maintainable.
- **API and Service-Level Bug Fixes**:
  - Corrected S3 upload/download calls in `SchematicService` to use the proper `s3_handler` methods.
  - Removed a redundant `orientation` parameter from the `create_schematic_from_canvas` API endpoint in `schematics.py`.

### Symbol Editor Implementation (June 2025)
**Problem**: Symbol Editor was not saving symbols properly, and couldn't load KiCad symbols
**Solution**:
- Added `symbol_data` field to ComponentUpdate model
- Created `/save-to-s3` endpoint to save symbols as .kicad_sym files
- Implemented `/kicad-to-canvas` endpoint for parsing KiCad symbols
- Fixed duplicate API prefix issue (/api/v1/api/v1/...)
- Added bidirectional conversion between KiCad format and canvas objects
**Technical Details**:
- Symbols saved to S3 at: `projects/{project_id}/symbols/{symbol_id}.kicad_sym`
- KiCad parser uses regex to extract shapes, pins, and properties
- Coordinate transformation: Canvas Y-axis inverted, 10x scale factor
- Pin angle conversion: KiCad (extension direction) vs Canvas (pointing direction)

### KiCad Schematic Export Fix (June 2025)
**Problem**: kiutils corrupts .kicad_sch files when symbols contain kicad_symbol_lib wrappers
**Solution**: 
- Complete rebuild of lib_symbols section in `_fix_schematic_format()`
- Manually construct proper KiCad symbol definitions
- Remove all kicad_symbol_lib contamination
- Fix orphaned symbol properties and sub-units
**Implementation**: See `backend/services/kicad/kicad_service.py` lines 670-820

### Component Orientation (December 2024)
- Added 90° correction for coordinate system differences
- Post-processing adds angle to `(at x y angle)` format

### Wire Export Implementation
- Custom serialization: `(wire (pts (xy x1 y1) (xy x2 y2)))`
- Multi-segment support via point pairs
- Post-processing insertion before sheet_instances

### Net Label Support
- Added NET_LABEL tool mode with Tag icon
- NetLabelTool for interactive placement
- Exports as KiCad Label objects

## Performance Optimizations

1. **Canvas Rendering**
   - Efficient Konva layer management
   - Minimal re-renders with selective subscriptions
   - Batch operations for multi-object updates

2. **API Efficiency**
   - Debounced search (300ms)
   - Result caching for component library
   - Presigned S3 URLs for file operations

3. **State Updates**
   - Immutable updates with spread operators
   - Selective component re-renders
   - Tool-specific event handlers

## Database Schema Notes

- UUID primary keys throughout
- Soft deletes via `deleted_at` timestamp
- JSON columns for metadata and properties
- Async SQLAlchemy with connection pooling
- Component table has 19,477 entries from KiCad libraries

## File Organization

**S3 Structure**:
```
projects/{project_id}/
  schematics/{schematic_id}.kicad_sch
  pcbs/{pcb_id}.kicad_pcb
  symbols/{symbol_id}.kicad_sym
```

**Temporary Files**: 
- Upload processing uses temp directory
- Automatic cleanup after processing
- KiCad file validation before storage