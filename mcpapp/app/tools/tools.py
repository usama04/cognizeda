"""CognizEDA MCP tool registration and routing."""

from __future__ import annotations

import json
from typing import Any, Awaitable, Callable, Dict, List, Mapping

import mcp.types as types

from settings import LOGGER
from app.mcp_server import mcp
from app.tools.metadata import get_tool_definitions
from app.core import handlers

ToolHandler = Callable[[Dict[str, Any]], Awaitable[Any]]


@mcp._mcp_server.list_tools()
async def _list_tools() -> List[types.Tool]:
    """Expose the CognizEDA tool definitions to ChatGPT."""
    return get_tool_definitions()


_TOOL_ROUTER: Mapping[str, ToolHandler] = {
    # Projects
    "create_project": handlers.handle_create_project,
    "list_projects": handlers.handle_list_projects,
    "get_project": handlers.handle_get_project,
    "get_project_full": handlers.handle_get_project_full,
    "update_project": handlers.handle_update_project,
    "delete_project": handlers.handle_delete_project,
    # Schematics
    "create_schematic": handlers.handle_create_schematic,
    "list_project_schematics": handlers.handle_list_project_schematics,
    "get_schematic": handlers.handle_get_schematic,
    "update_schematic": handlers.handle_update_schematic,
    "delete_schematic": handlers.handle_delete_schematic,
    "get_schematic_hierarchy": handlers.handle_get_schematic_hierarchy,
    "update_schematic_from_canvas": handlers.handle_update_schematic_from_canvas,
    "download_schematic": handlers.handle_download_schematic,
    # Symbols
    "generate_symbol": handlers.handle_generate_symbol,
    "download_symbol": handlers.handle_download_symbol,
    # Components
    "component_search": handlers.handle_component_search,
    "suggested_component": handlers.handle_suggested_component,
    "download_component": handlers.handle_download_component,
}


async def _call_tool_request(req: types.CallToolRequest) -> types.ServerResult:
    """Route tool invocations to handler coroutines."""

    tool_name = req.params.name
    handler = _TOOL_ROUTER.get(tool_name)
    args = req.params.arguments or {}

    if handler is None:
        message = f"Unknown tool: {tool_name}"
        LOGGER.error(message)
        return types.ServerResult(
            types.CallToolResult(
                content=[types.TextContent(type="text", text=message)],
                isError=True,
            )
        )

    LOGGER.info("Invoking tool %s with args %s", tool_name, args)

    try:
        result = await handler(args)
    except Exception as exc:  # pragma: no cover - surfaced to the caller
        LOGGER.exception("Tool %s failed: %s", tool_name, exc)
        return types.ServerResult(
            types.CallToolResult(
                content=[
                    types.TextContent(
                        type="text",
                        text=f"Error executing {tool_name}: {exc}",
                    )
                ],
                isError=True,
            )
        )

    LOGGER.debug("Tool %s returned structured payload keys: %s", tool_name, list(result.keys()) if isinstance(result, dict) else type(result))

    return types.ServerResult(
        types.CallToolResult(
            content=[
                types.TextContent(type="text", text=json.dumps(result, indent=2))
            ],
            structuredContent=result,
        )
    )


# Register call handler explicitly for FastMCP server
mcp._mcp_server.request_handlers[types.CallToolRequest] = _call_tool_request
