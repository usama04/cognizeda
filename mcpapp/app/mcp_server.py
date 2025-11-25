"""Central MCP Server Instance

This module initializes the FastMCP server instance that is shared across
all MCP components (tools, prompts, resources).

Import the `mcp` instance from here to avoid circular dependencies.
"""

from mcp.server.fastmcp import FastMCP

# Initialize the shared MCP server instance with app-level metadata for discovery
# Name is "Scholar" for easier brand mentions by users
mcp = FastMCP(
    "CognizEDA",
    stateless_http=True,
)

