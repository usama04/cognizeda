"""Widget Resources for CognizEDA MCP Server.

This module registers widget HTML files as MCP resources that can be
referenced by tools via the `openai/outputTemplate` metadata field.

Widgets are self-contained HTML files with inlined JavaScript and CSS,
built from the widgets/ directory using Vite.

Follows the pattern from ScholarMCP for proper ChatGPT Apps SDK integration.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Dict, List

import mcp.types as types

from app.mcp_server import mcp

LOGGER = logging.getLogger(__name__)

# MIME type for ChatGPT widgets
MIME_TYPE = "text/html+skybridge"

# Path to widget assets (built HTML files)
WIDGETS_ROOT = Path(__file__).parent.parent.parent / "widgets" / "assets"

# Widget definitions
WIDGETS: List[Dict[str, Any]] = [
    {
        "name": "schematic-viewer",
        "title": "CognizEDA Schematic Viewer",
        "uri": "ui://cognizeda/schematic-viewer.html",
        "description": "Interactive schematic viewer with pan/zoom and component visualization",
        "file": "schematic-viewer.html",
    },
    {
        "name": "component-search",
        "title": "CognizEDA Component Search",
        "uri": "ui://cognizeda/component-search.html",
        "description": "Component library search results with details and filtering",
        "file": "component-search.html",
    },
]


# =============================================================================
# RESOURCE DEFINITIONS
# =============================================================================

@mcp._mcp_server.list_resources()
async def list_resources() -> List[types.Resource]:
    """List available widget resources."""
    resources = []

    for widget in WIDGETS:
        LOGGER.info(f"[WIDGET REGISTRATION] Registering widget: {widget['name']}")

        meta = {
            "openai/outputTemplate": widget["uri"],
            "openai/widgetAccessible": True,
        }

        resources.append(
            types.Resource(
                name=widget["title"],
                title=widget["title"],
                uri=widget["uri"],
                description=widget["description"],
                mimeType=MIME_TYPE,
                _meta=meta,
            )
        )

        LOGGER.info(f"[WIDGET REGISTRATION] Successfully registered: {widget['name']}")

    LOGGER.info(f"[WIDGET REGISTRATION] Total widgets registered: {len(resources)}")
    return resources


# =============================================================================
# RESOURCE HANDLER
# =============================================================================

async def read_resource_handler(
    req: types.ReadResourceRequest,
) -> types.ServerResult:
    """Serve widget HTML files."""
    requested_uri = str(req.params.uri)

    LOGGER.info(f"[RESOURCE READ] Requested URI: {requested_uri}")

    # Find matching widget
    widget = None
    for w in WIDGETS:
        if w["uri"] == requested_uri:
            widget = w
            break

    if not widget:
        LOGGER.error(f"[RESOURCE READ] Unknown resource: {requested_uri}")
        LOGGER.error(f"[RESOURCE READ] Available widgets: {[w['uri'] for w in WIDGETS]}")
        return types.ServerResult(
            types.ReadResourceResult(
                contents=[],
                _meta={"error": f"Unknown resource: {requested_uri}"},
            )
        )

    LOGGER.info(f"[RESOURCE READ] Found widget: {widget['name']}")

    # Load static widget from file
    html_path = WIDGETS_ROOT / widget["file"]

    LOGGER.info(f"[RESOURCE READ] Looking for HTML at: {html_path}")
    LOGGER.info(f"[RESOURCE READ] Path exists: {html_path.exists()}")

    if not html_path.exists():
        LOGGER.error(f"[RESOURCE READ] HTML file not found: {html_path}")
        # Return error HTML instead of empty result
        error_html = f"""<!doctype html>
<html>
<head><title>Widget Not Found</title></head>
<body style="font-family: sans-serif; padding: 20px; background: #1a1a1a; color: #fff;">
  <h2>Widget Not Built</h2>
  <p>The {widget['name']} widget has not been built yet.</p>
  <p>Run the following commands:</p>
  <pre style="background: #333; padding: 10px; border-radius: 4px;">
cd mcpapp/widgets
pnpm install
pnpm build
  </pre>
</body>
</html>"""
        return types.ServerResult(
            types.ReadResourceResult(
                contents=[
                    types.TextResourceContents(
                        uri=widget["uri"],
                        mimeType=MIME_TYPE,
                        text=error_html,
                    )
                ],
                _meta={"error": f"Widget not built: {widget['name']}"},
            )
        )

    LOGGER.info(f"[RESOURCE READ] Reading HTML file...")
    html_content = html_path.read_text(encoding="utf-8")

    LOGGER.info(f"[RESOURCE READ] HTML loaded: {len(html_content)} bytes")

    resource_meta = {
        "openai/outputTemplate": widget["uri"],
        "openai/widgetPrefersBorder": True,
        "openai/widgetDescription": widget.get("description", ""),
    }

    LOGGER.info(f"[RESOURCE READ] Serving widget: {widget['name']}")

    return types.ServerResult(
        types.ReadResourceResult(
            contents=[
                types.TextResourceContents(
                    uri=widget["uri"],
                    mimeType=MIME_TYPE,
                    text=html_content,
                    _meta=resource_meta,
                )
            ]
        )
    )


# =============================================================================
# REGISTER RESOURCE HANDLER
# =============================================================================

# Register resource read handler - critical for serving widgets
mcp._mcp_server.request_handlers[types.ReadResourceRequest] = read_resource_handler

LOGGER.info("[WIDGETS] Resource handler registered")

# Log widget status at import time
for widget in WIDGETS:
    html_path = WIDGETS_ROOT / widget["file"]
    status = "AVAILABLE" if html_path.exists() else "NOT BUILT"
    LOGGER.info(f"[WIDGETS] {widget['name']}: {status}")
