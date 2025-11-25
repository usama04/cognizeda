"""Tool metadata for the CognizEDA MCP server."""

from __future__ import annotations

from copy import deepcopy
from typing import Any, Dict, List

import mcp.types as types

from app.tools.schemas import (
    COMPONENT_DOWNLOAD_SCHEMA,
    COMPONENT_SEARCH_SCHEMA,
    COMPONENT_SUGGEST_SCHEMA,
    PROJECT_CREATE_SCHEMA,
    PROJECT_ID_SCHEMA,
    PROJECT_LIST_SCHEMA,
    PROJECT_UPDATE_SCHEMA,
    SCHEMATIC_CANVAS_SCHEMA,
    SCHEMATIC_CREATE_SCHEMA,
    SCHEMATIC_DOWNLOAD_SCHEMA,
    SCHEMATIC_ID_SCHEMA,
    SCHEMATIC_LIST_SCHEMA,
    SCHEMATIC_UPDATE_SCHEMA,
    SYMBOL_DOWNLOAD_SCHEMA,
    SYMBOL_GENERATE_SCHEMA,
)

BRAND = "CognizEDA"
OUTPUT_TEMPLATE_URI = "ui://cognizeda/json-viewer"
NOAUTH_SECURITY: List[Dict[str, Any]] = [{"type": "noauth"}]
WIDGET_META_BASE = {
    "openai/outputTemplate": OUTPUT_TEMPLATE_URI,
    "openai/widgetAccessible": False,
    "openai/widgetDescription": "Renders CognizEDA tool data as formatted JSON.",
    "openai/widgetCSP": {
        "default-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "script-src": ["'self'", "'unsafe-inline'"],
    },
}


def _meta(
    *,
    invoking: str,
    invoked: str,
    keywords: List[str],
    usage_hints: str | None = None,
) -> Dict[str, Any]:
    data = deepcopy(WIDGET_META_BASE)
    data.update(
        {
            "securitySchemes": NOAUTH_SECURITY,
            "openai/toolInvocation/invoking": invoking,
            "openai/toolInvocation/invoked": invoked,
            "openai/discoveryKeywords": keywords,
            "openai/brandAttribution": BRAND,
        }
    )
    if usage_hints:
        data["openai/usageHints"] = usage_hints
    return data


def _read_only_annotations() -> dict:
    return {
        "destructiveHint": False,
        "openWorldHint": False,
        "readOnlyHint": True,
    }


def _write_annotations(destructive: bool = False) -> dict:
    return {
        "destructiveHint": destructive,
        "openWorldHint": False,
        "readOnlyHint": False,
    }


def get_tool_definitions() -> List[types.Tool]:
    """Return the list of CognizEDA tools exposed via MCP."""
    return [
        # ------------------------------------------------------------------ #
        # Project tools
        # ------------------------------------------------------------------ #
        types.Tool(
            name="create_project",
            title="Create Project",
            description="Use this when you need to create a fresh CognizEDA project workspace with optional metadata.",
            inputSchema=deepcopy(PROJECT_CREATE_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Creating a CognizEDA project",
                invoked="Project created",
                keywords=["project", "create", "eda"],
                usage_hints="Ideal when the user needs a new workspace before adding schematics.",
            ),
            annotations=_write_annotations(),
        ),
        types.Tool(
            name="list_projects",
            title="List Projects",
            description="Use this when you need a paginated list of CognizEDA projects filtered by status.",
            inputSchema=deepcopy(PROJECT_LIST_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Listing CognizEDA projects",
                invoked="Returned project summaries",
                keywords=["project", "list", "status"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="get_project",
            title="Get Project",
            description="Use this when you need the metadata for a single CognizEDA project by ID.",
            inputSchema=deepcopy(PROJECT_ID_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Fetching project",
                invoked="Returned project",
                keywords=["project", "details"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="get_project_full",
            title="Get Project (Full)",
            description="Use this when you need a project plus its related schematics and PCB summaries.",
            inputSchema=deepcopy(PROJECT_ID_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Fetching project relationships",
                invoked="Returned project with relationships",
                keywords=["project", "relationships", "overview"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="update_project",
            title="Update Project",
            description="Use this when you need to rename a project or update its description, metadata, or status.",
            inputSchema=deepcopy(PROJECT_UPDATE_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Updating project",
                invoked="Project updated",
                keywords=["project", "update"],
            ),
            annotations=_write_annotations(),
        ),
        types.Tool(
            name="delete_project",
            title="Delete Project",
            description="Use this when you need to deactivate a project that should no longer appear in listings.",
            inputSchema=deepcopy(PROJECT_ID_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Deleting project",
                invoked="Project deleted",
                keywords=["project", "delete"],
            ),
            annotations=_write_annotations(destructive=True),
        ),
        # ------------------------------------------------------------------ #
        # Schematic tools
        # ------------------------------------------------------------------ #
        types.Tool(
            name="create_schematic",
            title="Create Schematic",
            description="Use this when you need to add a schematic sheet to an existing project with page settings.",
            inputSchema=deepcopy(SCHEMATIC_CREATE_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Creating schematic",
                invoked="Schematic created",
                keywords=["schematic", "create"],
            ),
            annotations=_write_annotations(),
        ),
        types.Tool(
            name="list_project_schematics",
            title="List Project Schematics",
            description="Use this when you need every schematic associated with a project ID.",
            inputSchema=deepcopy(SCHEMATIC_LIST_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Listing schematics",
                invoked="Returned schematics",
                keywords=["schematic", "list"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="get_schematic",
            title="Get Schematic",
            description="Use this when you need a schematic's metadata and cached canvas data.",
            inputSchema=deepcopy(SCHEMATIC_ID_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Fetching schematic",
                invoked="Returned schematic",
                keywords=["schematic", "detail"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="update_schematic",
            title="Update Schematic",
            description="Use this when you need to rename a schematic or adjust sheet metadata.",
            inputSchema=deepcopy(SCHEMATIC_UPDATE_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Updating schematic",
                invoked="Schematic updated",
                keywords=["schematic", "update"],
            ),
            annotations=_write_annotations(),
        ),
        types.Tool(
            name="delete_schematic",
            title="Delete Schematic",
            description="Use this when you need to remove a schematic (and children) from a project.",
            inputSchema=deepcopy(SCHEMATIC_ID_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Deleting schematic",
                invoked="Schematic deleted",
                keywords=["schematic", "delete"],
            ),
            annotations=_write_annotations(destructive=True),
        ),
        types.Tool(
            name="get_schematic_hierarchy",
            title="Get Schematic Hierarchy",
            description="Use this when you need the sheet hierarchy rooted at a given schematic ID.",
            inputSchema=deepcopy(SCHEMATIC_ID_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Fetching schematic hierarchy",
                invoked="Returned hierarchy",
                keywords=["schematic", "hierarchy"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="update_schematic_from_canvas",
            title="Sync Canvas to KiCad",
            description="Use this when you need to persist canvas edits by generating a new KiCad schematic file.",
            inputSchema=deepcopy(SCHEMATIC_CANVAS_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Syncing canvas to KiCad",
                invoked="Canvas synced to KiCad",
                keywords=["schematic", "canvas", "kicad"],
                usage_hints="Call after the user edits canvas objects and wants an updated KiCad file.",
            ),
            annotations=_write_annotations(),
        ),
        types.Tool(
            name="download_schematic",
            title="Download Schematic",
            description="Use this when you need a presigned URL and filename for downloading a schematic.",
            inputSchema=deepcopy(SCHEMATIC_DOWNLOAD_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Preparing schematic download",
                invoked="Returned download link",
                keywords=["schematic", "download"],
            ),
            annotations=_read_only_annotations(),
        ),
        # ------------------------------------------------------------------ #
        # Symbol tools
        # ------------------------------------------------------------------ #
        types.Tool(
            name="generate_symbol",
            title="Generate Symbol",
            description="Use this when you need to turn canvas geometry into a KiCad symbol string.",
            inputSchema=deepcopy(SYMBOL_GENERATE_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Generating symbol",
                invoked="Symbol generated",
                keywords=["symbol", "kicad"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="download_symbol",
            title="Download Symbol",
            description="Use this when you need the KiCad symbol content tied to a particular component.",
            inputSchema=deepcopy(SYMBOL_DOWNLOAD_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Preparing symbol download",
                invoked="Returned symbol payload",
                keywords=["symbol", "download"],
            ),
            annotations=_read_only_annotations(),
        ),
        # ------------------------------------------------------------------ #
        # Component tools
        # ------------------------------------------------------------------ #
        types.Tool(
            name="component_search",
            title="Search Components",
            description="Use this when you need to search CognizEDA component libraries with filters.",
            inputSchema=deepcopy(COMPONENT_SEARCH_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Searching components",
                invoked="Returned components",
                keywords=["component", "search", "library"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="suggested_component",
            title="Component Suggestions",
            description="Use this when you need auto-complete style component suggestions for a text prefix.",
            inputSchema=deepcopy(COMPONENT_SUGGEST_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Fetching component suggestions",
                invoked="Returned suggestions",
                keywords=["component", "suggestions"],
            ),
            annotations=_read_only_annotations(),
        ),
        types.Tool(
            name="download_component",
            title="Download Component Symbol",
            description="Use this when you need the KiCad symbol payload for a specific component.",
            inputSchema=deepcopy(COMPONENT_DOWNLOAD_SCHEMA),
            securitySchemes=NOAUTH_SECURITY,
            _meta=_meta(
                invoking="Preparing component download",
                invoked="Returned component payload",
                keywords=["component", "download"],
            ),
            annotations=_read_only_annotations(),
        ),
    ]
