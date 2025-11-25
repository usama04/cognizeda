"""Minimal entry point for the CognizEDA MCP server."""

from __future__ import annotations

from settings import LOGGER, settings
from app.mcp_server import mcp
import app.register_mcp  # noqa: F401  # side-effect import registers tools/prompts


# Expose a Starlette-compatible app for the FastMCP HTTP transport
app = mcp.streamable_http_app()
LOGGER.info("CognizEDA MCP app initialized")


def main() -> None:
    """Run the MCP server via uvicorn for local development."""
    import uvicorn

    host = settings.server.host
    port = settings.server.port
    LOGGER.info("Starting CognizEDA MCP server on http://%s:%s", host, port)
    uvicorn.run(app, host=host, port=port, log_level="info")


if __name__ == "__main__":
    main()
