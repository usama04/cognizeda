"""JSON Schemas for CognizEDA MCP tools."""

from typing import Any, Dict


def _object_schema(properties: Dict[str, Any], *, required=None, additional=True) -> Dict[str, Any]:
    """Build a JSON Schema object.

    NOTE: ChatGPT Apps SDK doesn't support empty required arrays.
    Only include 'required' field if there are actually required fields.
    """
    schema: Dict[str, Any] = {
        "type": "object",
        "properties": properties,
        "additionalProperties": additional,
    }
    # Only add 'required' if there are actually required fields
    if required:
        schema["required"] = required
    return schema


# ============================================================================
# Project tool schemas
# ============================================================================

PROJECT_CREATE_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "name": {
            "type": "string",
            "description": "Human friendly project name",
        },
        "description": {
            "type": "string",
            "description": "Optional project summary",
        },
        "project_type": {
            "type": "string",
            "description": "Domain specific project type",
            "default": "project",
        },
        "project_metadata": {
            "type": "object",
            "description": "Arbitrary metadata blob stored with the project",
            "additionalProperties": True,
        },
    },
    required=["name"],
)

PROJECT_LIST_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "status": {
            "type": "string",
            "description": "Project status filter (e.g. active, archived)",
            "default": "active",
        },
        "limit": {
            "type": "integer",
            "description": "Maximum results to return",
            "default": 20,
        },
        "offset": {
            "type": "integer",
            "description": "Results offset for pagination",
            "default": 0,
        },
    }
)

PROJECT_ID_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "project_id": {
            "type": "string",
            "description": "Unique project identifier",
        }
    },
    required=["project_id"],
)

PROJECT_UPDATE_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "project_id": {
            "type": "string",
            "description": "Target project identifier",
        },
        "name": {"type": "string"},
        "description": {"type": "string"},
        "project_metadata": {"type": "object", "additionalProperties": True},
        "status": {"type": "string"},
    },
    required=["project_id"],
)


# ============================================================================
# Schematic tool schemas
# ============================================================================

SCHEMATIC_CREATE_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "project_id": {
            "type": "string",
            "description": "Owning project identifier",
        },
        "name": {
            "type": "string",
            "description": "Schematic sheet name",
        },
        "description": {"type": "string"},
        "sheet_number": {
            "type": "integer",
            "description": "Sheet index in the hierarchy",
            "default": 1,
        },
        "parent_sheet_id": {"type": "string"},
        "page_size": {
            "type": "string",
            "description": "KiCad page size (A4, Letter, etc.)",
            "default": "A4",
        },
        "orientation": {
            "type": "string",
            "description": "Page orientation (landscape/portrait)",
            "default": "landscape",
        },
    },
    required=["project_id", "name"],
)

SCHEMATIC_ID_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "schematic_id": {
            "type": "string",
            "description": "Schematic identifier",
        }
    },
    required=["schematic_id"],
)

SCHEMATIC_LIST_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "project_id": {
            "type": "string",
            "description": "Project identifier whose schematics to list",
        }
    },
    required=["project_id"],
)

SCHEMATIC_UPDATE_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "schematic_id": {
            "type": "string",
            "description": "Target schematic identifier",
        },
        "name": {"type": "string"},
        "description": {"type": "string"},
        "sheet_number": {"type": "integer"},
        "page_size": {"type": "string"},
        "orientation": {"type": "string"},
        "cached_data": {
            "type": "object",
            "description": "Canvas cache blob to persist alongside KiCad output",
            "additionalProperties": True,
        },
    },
    required=["schematic_id"],
)

SCHEMATIC_CANVAS_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "schematic_id": {
            "type": "string",
            "description": "Schematic identifier to update",
        },
        "canvas_data": {
            "type": "object",
            "description": "Canvas payload with placed objects and metadata",
            "additionalProperties": True,
        },
    },
    required=["schematic_id", "canvas_data"],
)

SCHEMATIC_DOWNLOAD_SCHEMA = SCHEMATIC_ID_SCHEMA


# ============================================================================
# Symbol tool schemas
# ============================================================================

SYMBOL_GENERATE_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "symbol_name": {
            "type": "string",
            "description": "Symbol name to embed within the KiCad file",
        },
        "canvas_data": {
            "type": "object",
            "description": "Canvas description containing pins, shapes, and metadata",
            "additionalProperties": True,
        },
        "reference": {
            "type": "string",
            "description": "Reference prefix (defaults to U)",
            "default": "U",
        },
        "value": {
            "type": "string",
            "description": "Display value for the symbol",
        },
    },
    required=["symbol_name", "canvas_data"],
)

SYMBOL_DOWNLOAD_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "component_id": {
            "type": "string",
            "description": "Component identifier tied to the requested symbol",
        },
        "encoding": {
            "type": "string",
            "enum": ["base64", "text"],
            "description": "Preferred representation for the symbol payload (default: base64)",
            "default": "base64",
        },
    },
    required=["component_id"],
)


# ============================================================================
# Component tool schemas
# ============================================================================

COMPONENT_SEARCH_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "query": {
            "type": "string",
            "description": "Full text search term (optional)",
        },
        "library_name": {
            "type": "string",
            "description": "Limit to a single component library (optional)",
        },
        "component_type": {
            "type": "string",
            "description": "Component type filter (e.g., resistor, IC) (optional)",
        },
        "tags": {
            "type": "array",
            "description": "Tag filters applied with logical AND",
            "items": {"type": "string"},
        },
        "is_active": {
            "type": "boolean",
            "description": "Include only active components",
            "default": True,
        },
        "is_verified": {
            "type": "boolean",
            "description": "Filter by verification state (optional)",
        },
        "limit": {
            "type": "integer",
            "description": "Maximum rows to return",
            "default": 50,
        },
        "offset": {
            "type": "integer",
            "description": "Results offset for pagination",
            "default": 0,
        },
    },
    additional=False,
)

COMPONENT_SUGGEST_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "query": {
            "type": "string",
            "description": "Prefix or free text to base suggestions on",
        },
        "limit": {
            "type": "integer",
            "description": "Maximum number of suggestions",
            "default": 5,
        },
    },
    required=["query"],
)

COMPONENT_DOWNLOAD_SCHEMA: Dict[str, Any] = _object_schema(
    {
        "component_id": {
            "type": "string",
            "description": "Component identifier to download",
        },
        "encoding": {
            "type": "string",
            "enum": ["base64", "text"],
            "default": "base64",
            "description": "Representation for symbol payload (base64 recommended for binary safety)",
        },
    },
    required=["component_id"],
)
