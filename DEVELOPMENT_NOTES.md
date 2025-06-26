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

### ❌ Known Issues
- **Symbol Parser Completely Failing** (December 2024)
  - Returns null for ALL 19,477 symbols
  - Hardcoded fallbacks (R, C, D) mask the issue
  - Components without fallbacks (GND, MCU) show as rectangles
  - Wire terminals not snapping to component pins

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

### KiCad Export Fix (June 2025)
**Problem**: Symbols showed "??" in KiCad
**Solution**: 
- Fetch symbol_data from database during export
- Post-process to fix lib_symbol IDs
- Regex replacement: `"R"` → `"Device:R"`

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