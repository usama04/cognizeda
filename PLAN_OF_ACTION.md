# CognizEDA - AI-Powered Electrical Design Platform

## Project Vision
Building an **AI-first electrical design platform** where AI agents (like Cursor, GitHub Copilot) collaboratively design circuits with human engineers. Real-time visual feedback through web interface while agents manipulate designs programmatically.

## Core Design Principles
- 🤖 **Agent-First APIs** - Every operation available programmatically
- 👁️ **Visual Feedback** - Real-time canvas updates show agent actions
- 🔄 **Bidirectional Editing** - Agents and humans edit simultaneously  
- 📦 **KiCad Compatible** - Industry-standard format
- 🚀 **Real-time Collaboration** - WebSocket for live interaction

## Use Cases
1. **AI Circuit Assistant** - Generate schematics from natural language
2. **Real-time Collaboration** - See agent changes instantly
3. **Context-Aware Suggestions** - Analyze and improve designs
4. **Automated Validation** - Continuous ERC/DRC checks
5. **Design Pattern Application** - Apply best practices automatically

## API Documentation Updates (June 2025)

### Symbol Editor APIs

**Symbol Management**
- `POST /api/v1/symbols/parse-canvas-to-kicad` - Convert canvas objects to KiCad symbol format
- `POST /api/v1/symbols/kicad-to-canvas` - Parse KiCad symbol files to canvas format
- `POST /api/v1/symbols/save-to-s3` - Save symbol to S3 and update component
- `PUT /api/v1/components/{id}` - Now includes `symbol_data` field for updates

**Key Features**
- Symbols stored in S3 at: `projects/{project_id}/symbols/{symbol_id}.kicad_sym`
- Bidirectional conversion maintains all symbol properties
- Coordinate transformation handles KiCad's inverted Y-axis
- Pin angle conversion between KiCad (extension) and Canvas (pointing) directions

## Agent Tool APIs

### Schematic Editor Tools
**Component Operations**
- `search_components(query, filters)` - Natural language search
- `place_component(id, position, rotation)` - Add with intelligent positioning
- `update_component_properties(ref_des, props)` - Modify values/footprints
- `find_component_alternatives(id)` - Suggest replacements
- `analyze_component_usage(ref_des)` - Verify correct usage

**Connectivity Tools**
- `create_wire(start, end, waypoints)` - Auto-routing
- `create_bus(signals, start, end)` - Multi-signal connections
- `add_net_label(position, text)` - Name critical nets
- `trace_net(net_name)` - Follow connections
- `find_unconnected_pins()` - Identify missing connections

**Analysis Tools**
- `identify_circuit_blocks()` - Recognize functional sections
- `run_erc()` - Electrical rules checking
- `analyze_power_distribution()` - Verify power integrity
- `extract_netlist()` - Get connectivity data
- `estimate_current_draw()` - Power consumption analysis

**Bulk Operations**
- `create_from_description(text)` - Generate from natural language
- `apply_design_pattern(pattern, params)` - Use templates
- `optimize_layout()` - Reorganize for clarity
- `batch_update(criteria, updates)` - Mass changes

### Symbol Editor Tools
**Creation Tools**
- `generate_from_datasheet(pdf_url)` - Parse PDFs
- `create_symbol_outline(shape, dims)` - Draw bodies
- `add_pins(positions, properties)` - Place pins
- `import_from_description(text)` - AI generation

**Organization Tools**
- `arrange_pins_by_function()` - Logical grouping
- `create_alternate_symbols()` - Multi-unit parts
- `validate_against_standard()` - Check compliance
- `optimize_for_readability()` - Clean layout

### PCB Editor Tools (Future)
**Placement Tools**
- `auto_place_components(strategy)` - Intelligent positioning
- `group_by_function()` - Logical organization
- `optimize_for_thermal()` - Heat management
- `maintain_symmetry()` - Aesthetic layouts

**Routing Tools**
- `auto_route(rules)` - Intelligent traces
- `route_differential_pairs()` - High-speed signals
- `add_vias(net, positions)` - Layer transitions
- `optimize_trace_width(current)` - Current capacity

## Agent Integration Requirements

1. **Real-time Feedback**
   - WebSocket for live updates
   - Operation queuing and conflict resolution
   - Visual indicators for agent actions
   - Undo/redo with attribution

2. **Context Awareness**
   - Project-wide understanding
   - Design intent preservation
   - Historical decision tracking
   - Pattern learning from user actions

3. **Safety & Validation**
   - Pre-flight checks before changes
   - Continuous validation during edits
   - Human approval for critical changes
   - Rollback capabilities

4. **Performance**
   - Batch operation support
   - Incremental updates
   - Caching for repeated operations
   - Rate limiting per agent

## Development Roadmap

### ✅ Phase 1-4: Foundation [COMPLETED]
- Backend infrastructure (FastAPI, PostgreSQL, S3)
- API endpoints for all entities
- Frontend canvas with Konva.js
- Schematic editor with full functionality

### ✅ Phase 4.1: Symbol Editor [COMPLETED - June 2025]
- [x] Symbol generation API endpoint
- [x] Canvas to KiCad conversion
- [x] Symbol editor UI (like schematic editor)
- [x] Drawing tools for symbols (rectangle, circle, polyline, pin)
- [x] Pin placement and configuration with properties
- [x] KiCad .kicad_sym format support (save/load)
- [x] Symbol library management
- [x] Save symbols to S3 storage
- [x] Load and edit existing KiCad symbols
- [x] Bidirectional KiCad <-> Canvas conversion

### 📋 Phase 5: Agent Integration Foundation
- [ ] WebSocket infrastructure
- [ ] Agent-specific APIs
- [ ] Authentication & authorization
- [ ] Operation history and rollback

### 📋 Phase 6: Agent Intelligence APIs
- [ ] Circuit pattern recognition
- [ ] Connection intelligence
- [ ] Real-time validation engine
- [ ] BOM automation

### 📋 Phase 7: PCB Editor with Agent Support
- [ ] PCB canvas implementation
- [ ] Agent-assisted placement
- [ ] Intelligent routing
- [ ] Real-time DRC
- [ ] 3D visualization

### 📋 Phase 8: Agent SDKs & Documentation
- [ ] Python SDK for agents
- [ ] TypeScript SDK
- [ ] Agent marketplace
- [ ] Testing framework

## Technology Stack

**Frontend**: React 18, TypeScript, Vite, Konva.js, Zustand, Tailwind CSS  
**Backend**: FastAPI, PostgreSQL, AWS S3, kiutils, SQLAlchemy (async)  
**Format**: KiCad open standard for compatibility  
**Agent**: WebSocket, batch APIs, operation history