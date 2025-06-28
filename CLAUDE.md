# CLAUDE.md

Quick reference guide for development with Claude Code.

## Project Overview

CognizEDA2 - Web-based EDA tool using KiCad format with React frontend and FastAPI backend.

**Current Status: Phase 4.1 - Symbol Editor (COMPLETED)**
- Symbol Editor fully functional with KiCad format support
- Can create, edit, and save symbols to S3
- Bidirectional KiCad <-> Canvas conversion working
- Phase 4 (Schematic editor) is complete and functional

## Development Commands

### Frontend
```bash
cd frontend
npm install
npm run dev          # localhost:5173
npm run build
```

### Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate  # Windows: venv\Scripts\activate
make install-all
make createdb        # Requires Docker postgres
make migrate-up
make run            # localhost:8000
```

## Project Structure
```
CognizEDA2/
├── backend/
│   ├── api/         # FastAPI endpoints
│   ├── db/          # Models and operations
│   ├── services/    # Business logic (SchematicService, PCBService, etc.)
│   └── main.py
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── modals/     # ComponentLibrary, CreateSchematic
│   │   │   ├── panels/     # ProjectNav, Properties
│   │   │   ├── canvas/     # Konva rendering
│   │   │   └── toolbar/    # Tool selection
│   │   ├── api/           # API client
│   │   ├── stores/        # Zustand canvasStore
│   │   └── types/         # TypeScript interfaces
│   └── package.json
└── openapi.json     # In backend/
```

## Critical Development Notes

- **NO TEST SCRIPTS** - Manual testing only
- **NO HARDCODING** - Everything from KiCad files
- **NO UNAUTHORIZED DOCS** - Ask before updating documentation
- **UUID PRIMARY KEYS** - All database entities
- **CANVAS STATE** - Source of truth, KiCad generated on-demand
- **TOOL PATTERN** - Each tool manages own state/events

## Known Issues

### Schematic Symbol Parser (December 2024)
- Parser returns null for complex symbols IN SCHEMATIC EDITOR (not Symbol Editor)
- Hardcoded symbols work (R, C, D) but mask the parser failure
- Components without hardcoded symbols (GND, MCU) show as rectangles in schematics
- Wire terminals not snapping to component pins
- Note: Symbol Editor works correctly - this issue only affects schematic canvas rendering

## Code Conventions

**Backend**: Async FastAPI, Pydantic validation, Repository pattern via "Ops" classes
**Frontend**: TypeScript strict, Zustand state, functional components, kebab-case files
**API**: RESTful with consistent error handling, presigned S3 URLs for files