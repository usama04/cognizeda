"""MCP Component Registration

This module imports all MCP components (tools, prompts, resources) to ensure
they are properly registered with the central MCP server instance.

Import this module in main.py AFTER importing mcp_server to register everything.
"""

# Import tools to register them
from app.tools import tools

# Import prompts to register them
from app.prompts import prompts

# Widgets/resources are optional; guard the import until they exist.
try:  # pragma: no cover - optional
    from app.resources import widgets  # type: ignore
except ImportError:
    widgets = None  # Explicitly document absence for tooling

# External MCP bridge registration - DEACTIVATED
# Commenting out to use internal widgets only due to unresolved proxy issues
# import app.external.register  # noqa: F401  # side-effect import
