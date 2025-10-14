# CognizEDA Widgets

Interactive widgets for ChatGPT Apps SDK integration.

## Setup

```bash
npm install
```

## Build

```bash
npm run build
```

This builds widgets to `backend/static/widgets/` directory.

## Widgets

### SchematicWidget
Displays circuit schematics with:
- Pan/zoom navigation
- Component and wire rendering
- Net label display

### SymbolWidget
Displays component symbols with:
- Pin visualization
- Shape rendering
- Electrical type indicators

## Development

```bash
npm run dev
```

Then access at:
- `http://localhost:5173/src/schematic-widget/index.html`
- `http://localhost:5173/src/symbol-widget/index.html`

## Testing with Data

Append canvas data as URL parameter:
```
?data=<URL_ENCODED_JSON>
```

Or set `window.canvasData` in console.

