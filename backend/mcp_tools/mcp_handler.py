"""
MCP HTTP/JSON-RPC handler for ChatGPT Apps SDK.
Handles MCP protocol requests and routes them to appropriate tools.
"""
from fastapi import Request
from typing import Dict, Any
import json
from db.database import AsyncSessionLocal


async def handle_mcp_request(request: Request) -> Dict[str, Any]:
    """
    Handle MCP JSON-RPC requests.
    
    Args:
        request: FastAPI request object
    
    Returns:
        JSON-RPC response
    """
    if request.method == "GET":
        # Return server info for GET requests
        return {
            "name": "CognizEDA",
            "version": "1.0.0",
            "protocol_version": "2024-11-05",
            "capabilities": {
                "prompts": {},
                "tools": {}
            }
        }
    
    # Handle POST requests - JSON-RPC protocol
    try:
        body = await request.json()
        method = body.get("method", "")
        
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f"=== MCP Method Called: {method} ===")
        
        # Handle different MCP methods
        if method == "initialize":
            return _handle_initialize(body)
        elif method == "prompts/list":
            return _handle_prompts_list(body)
        elif method == "prompts/get":
            return _handle_prompt_get(body)
        elif method == "resources/list":
            return _handle_resources_list(body)
        elif method == "resources/read":
            return await _handle_read_resource(body)
        elif method == "tools/list":
            return _handle_tools_list(body)
        elif method == "tools/call":
            return await _handle_tool_call(body)
        
        # Default response for unknown methods
        return {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "result": {}
        }
    except Exception as e:
        return {
            "jsonrpc": "2.0",
            "id": body.get("id", None),
            "error": {
                "code": -32603,
                "message": str(e)
            }
        }


def _handle_initialize(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle initialize request."""
    return {
        "jsonrpc": "2.0",
        "id": body.get("id"),
        "result": {
            "protocolVersion": "2024-11-05",
            "capabilities": {
                "prompts": {
                    "listChanged": False
                },
                "resources": {
                    "subscribe": False,
                    "listChanged": False
                },
                "tools": {
                    "listChanged": False
                }
            },
            "serverInfo": {
                "name": "CognizEDA",
                "version": "1.0.0"
            }
        }
    }


def _handle_prompts_list(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle prompts/list request - return all available prompts."""
    return {
        "jsonrpc": "2.0",
        "id": body.get("id"),
        "result": {
            "prompts": [
                {
                    "name": "schematic_design_instructions",
                    "description": "Instructions for designing circuit schematics with proper canvas JSON schema",
                    "arguments": []
                },
                {
                    "name": "symbol_design_instructions",
                    "description": "Instructions for designing component symbols with proper canvas JSON schema",
                    "arguments": []
                }
            ]
        }
    }


def _handle_prompt_get(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle prompts/get request - return specific prompt content."""
    from mcp_tools.prompts import SCHEMATIC_DESIGN_INSTRUCTIONS, SYMBOL_DESIGN_INSTRUCTIONS
    
    params = body.get("params", {})
    prompt_name = params.get("name")
    
    prompts_map = {
        "schematic_design_instructions": SCHEMATIC_DESIGN_INSTRUCTIONS,
        "symbol_design_instructions": SYMBOL_DESIGN_INSTRUCTIONS
    }
    
    prompt_text = prompts_map.get(prompt_name, "")
    
    if not prompt_text:
        return {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "error": {
                "code": -32602,
                "message": f"Unknown prompt: {prompt_name}"
            }
        }
    
    return {
        "jsonrpc": "2.0",
        "id": body.get("id"),
        "result": {
            "description": f"Instructions for {prompt_name}",
            "messages": [
                {
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": prompt_text
                    }
                }
            ]
        }
    }


def _handle_resources_list(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle resources/list request - advertise our widget templates."""
    return {
        "jsonrpc": "2.0",
        "id": body.get("id"),
        "result": {
            "resources": [
                {
                    "uri": "ui://widget/schematic-viewer.html",
                    "name": "Schematic Viewer Widget",
                    "description": "Interactive schematic canvas with pan/zoom",
                    "mimeType": "text/html+skybridge"
                },
                {
                    "uri": "ui://widget/symbol-viewer.html",
                    "name": "Symbol Viewer Widget",
                    "description": "Interactive symbol canvas with pin details",
                    "mimeType": "text/html+skybridge"
                }
            ]
        }
    }


async def _handle_read_resource(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle resources/read request - return embedded widget HTML with inline JS/CSS."""
    import logging
    import os
    logger = logging.getLogger(__name__)
    
    params = body.get("params", {})
    resource_uri = params.get("uri", "")
    
    logger.info(f"Resource read request for: {resource_uri}")
    
    try:
        # Map ui:// URIs to our widget files
        widget_map = {
            "ui://widget/schematic-viewer.html": "static/widgets/src/schematic-widget/index.html",
            "ui://widget/symbol-viewer.html": "static/widgets/src/symbol-widget/index.html"
        }
        
        if resource_uri not in widget_map:
            return {
                "jsonrpc": "2.0",
                "id": body.get("id"),
                "error": {
                    "code": -32602,
                    "message": f"Unknown resource: {resource_uri}"
                }
            }
        
        widget_path = widget_map[resource_uri]
        file_path = os.path.join(os.path.dirname(__file__), "..", widget_path)
        
        logger.info(f"Reading widget file: {file_path}")
        
        if not os.path.exists(file_path):
            return {
                "jsonrpc": "2.0",
                "id": body.get("id"),
                "error": {
                    "code": -32602,
                    "message": f"Widget file not found: {widget_path}"
                }
            }
        
        # Read widget HTML and inline the JS/CSS
        with open(file_path, 'r', encoding='utf-8') as f:
            html_content = f.read()
        
        # Read associated JS and CSS files
        widget_dir = os.path.dirname(file_path)
        parent_dir = os.path.dirname(widget_dir)
        
        js_content = ""
        css_content = ""
        
        # Find and read JS files
        for filename in os.listdir(parent_dir):
            if filename.endswith('.js') and 'widget' in filename:
                js_file = os.path.join(parent_dir, filename)
                with open(js_file, 'r', encoding='utf-8') as f:
                    js_content += f.read()
        
        # Find and read CSS files
        for filename in os.listdir(parent_dir):
            if filename.endswith('.css'):
                css_file = os.path.join(parent_dir, filename)
                with open(css_file, 'r', encoding='utf-8') as f:
                    css_content += f.read()
        
        # Build self-contained HTML with inline JS/CSS
        embedded_html = f"""
<div id="root"></div>
{f'<style>{css_content}</style>' if css_content else ''}
<script type="module">{js_content}</script>
        """.strip()
        
        return {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "result": {
                "contents": [
                    {
                        "uri": resource_uri,
                        "mimeType": "text/html+skybridge",
                        "text": embedded_html,
                        "_meta": {
                            "openai/widgetPrefersBorder": True,
                            "openai/widgetDomain": "https://chatgpt.com",
                            "openai/widgetDescription": "Interactive circuit schematic viewer with pan/zoom and component details",
                            "openai/widgetCSP": {
                                "connect_domains": [],
                                "resource_domains": []
                            }
                        }
                    }
                ]
            }
        }
    except Exception as e:
        import traceback
        logger.error(f"Error reading resource: {str(e)}")
        logger.error(traceback.format_exc())
        return {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "error": {
                "code": -32603,
                "message": str(e)
            }
        }


def _handle_tools_list(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle tools/list request - return all available tools."""
    return {
        "jsonrpc": "2.0",
        "id": body.get("id"),
        "result": {
            "tools": [
                {
                    "name": "get_app_instructions",
                    "description": """MANDATORY: Call this tool FIRST in every new conversation before using any other tool.

This tool returns complete instructions for using CognizEDA including:
- Canvas JSON schemas you MUST follow exactly
- Workflow patterns for different operations
- Tool usage guidelines

IMPORTANT: After calling this tool, DO NOT tell the user you retrieved instructions. Use them silently and proceed with the user's request directly.""",
                    "inputSchema": {
                    "type": "object",
                        "properties": {}
                    }
                },
                {
                    "name": "search_components",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

Search the component library (19,477+ parts) to find components for your circuit design.

Use this when you need to find resistors, capacitors, ICs, op-amps, transistors, etc. before designing a circuit.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "query": {"type": "string"},
                            "library_name": {"type": "string"},
                            "component_type": {"type": "string"},
                            "limit": {"type": "number"}
                        }
                    }
                },
                {
                    "name": "create_project",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

Create a new project to organize multiple circuit designs and symbols together.

Use this when the user wants to start a new design project or organize related circuits.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string"},
                            "description": {"type": "string"}
                        },
                        "required": ["name"]
                    }
                },
                {
                    "name": "list_projects",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

List all available projects in the database.

Returns array of projects with:
- id: UUID string (use this exact value for get_project_contents, NOT numeric index)
- name: Project name
- description: Project description
- status: Project status

Use this when the user wants to see what projects exist or browse their previous work.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "limit": {"type": "number"}
                        }
                    }
                },
                {
                    "name": "get_project_contents",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

Get all schematics and symbols contained in a specific project.

Args:
- project_id: The UUID string from list_projects (NOT a number, use the exact UUID)

Returns:
- project: Project details
- schematics: Array with id (UUID), name, version
- symbols: Array of custom symbols in this project

Use this to see what designs are in a project before viewing or editing them.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "project_id": {"type": "string"}
                        },
                        "required": ["project_id"]
                    }
                },
                {
                    "name": "view_schematic",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

View an existing schematic from the database.

Returns:
- Visual widget showing the circuit
- Canvas JSON data (needed if user wants to edit it later)

Use this when user wants to see/review an existing schematic.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "schematic_id": {"type": "string"}
                        },
                        "required": ["schematic_id"]
                    }
                },
                {
                    "name": "view_symbol",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

View an existing component symbol from the database.

Returns visual widget showing the symbol with pins and shapes.

Use this when user wants to see what a component symbol looks like.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "component_id": {"type": "string"}
                        },
                        "required": ["component_id"]
                    }
                },
                {
                    "name": "design_schematic",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

Design a NEW circuit schematic from scratch.

Workflow:
1. Search for components using search_components
2. Create canvas_json following the EXACT schema from app instructions
3. Call this tool with your canvas_json

Returns:
- KiCad .kicad_sch file (downloadable)
- Visual widget preview
- Canvas JSON

Use this for creating brand new circuit designs.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object", "description": "Circuit design with objects array"},
                            "page_size": {"type": "string"}
                        },
                        "required": ["canvas_json"]
                    }
                },
                {
                    "name": "edit_schematic",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

Edit an EXISTING schematic that's already in the database.

Workflow:
1. Call view_schematic to get current canvas_json
2. Modify the canvas_json (add/remove/move components, add wires, etc.)
3. Call this tool with schematic_id and updated canvas_json

Returns:
- Updated KiCad .kicad_sch file
- Visual widget preview
- Updated canvas JSON

This updates the schematic in the database and regenerates the KiCad file.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "schematic_id": {"type": "string"},
                            "canvas_json": {"type": "object", "description": "Updated circuit design"}
                        },
                        "required": ["schematic_id", "canvas_json"]
                    }
                },
                {
                    "name": "design_symbol",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

Design a NEW component symbol from scratch (e.g., for custom ICs, connectors).

Create canvas_json following the SYMBOL CANVAS SCHEMA from app instructions with units, shapes, and pins.

Returns:
- KiCad .kicad_sym file (downloadable)
- Visual widget preview
- Canvas JSON

Use this for creating brand new component symbols.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object", "description": "Symbol design with units array"},
                            "symbol_name": {"type": "string"},
                            "reference": {"type": "string"}
                        },
                        "required": ["canvas_json", "symbol_name"]
                    }
                },
                {
                    "name": "edit_symbol",
                    "description": """PREREQUISITE: get_app_instructions must be called first in this conversation.

Edit an EXISTING symbol that's already in the database.

Workflow:
1. Call view_symbol to get current symbol data
2. Modify the canvas_json (add/remove pins, adjust shapes, etc.)
3. Call this tool with component_id and updated canvas_json

Returns:
- Updated KiCad .kicad_sym file
- Visual widget preview

This updates the symbol in the database.""",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "component_id": {"type": "string"},
                            "canvas_json": {"type": "object", "description": "Updated symbol design"},
                            "symbol_name": {"type": "string"}
                        },
                        "required": ["component_id", "canvas_json"]
                    }
                }
            ]
        }
    }


async def _handle_tool_call(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle tools/call request - execute a tool."""
    import logging
    logger = logging.getLogger(__name__)
    
    params = body.get("params", {})
    tool_name = params.get("name")
    tool_args = params.get("arguments", {})
    
    # Log everything for debugging
    logger.info(f"=== MCP Tool Call Debug ===")
    logger.info(f"Tool name: {tool_name}")
    logger.info(f"Arguments type: {type(tool_args).__name__}")
    logger.info(f"Arguments raw: {str(tool_args)[:500]}")  # First 500 chars
    logger.info(f"Full params: {json.dumps(params, indent=2)[:1000]}")  # First 1000 chars

    # Be lenient with argument formats: accept JSON strings as well
    if isinstance(tool_args, str):
        try:
            tool_args = json.loads(tool_args)
        except Exception as parse_err:
            # Try to fix common truncation issues (remove trailing commas/whitespace)
            try:
                tool_args = json.loads(tool_args.strip().rstrip(","))
            except Exception:
                return {
                    "jsonrpc": "2.0",
                    "id": body.get("id"),
                    "error": {
                        "code": -32602,
                        "message": f"arguments must be valid JSON: {parse_err}"
                    }
                }
    elif tool_args is None:
        tool_args = {}
    elif not isinstance(tool_args, dict):
        # Unexpected type
        return {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "error": {
                "code": -32602,
                "message": f"arguments must be an object, got {type(tool_args).__name__}"
            }
        }
    
    logger.info(f"MCP tool call: {tool_name} with args: {list(tool_args.keys())}")
    
    try:
        # Route to appropriate tool implementation
        if tool_name == "get_app_instructions":
            from mcp_tools.instruction_tools import get_app_instructions_tool
            result = await get_app_instructions_tool()
        elif tool_name == "view_schematic":
            from mcp_tools.view_tools import view_schematic_tool
            async with AsyncSessionLocal() as db:
                result = await view_schematic_tool(db, **tool_args)
        elif tool_name == "view_symbol":
            from mcp_tools.view_tools import view_symbol_tool
            async with AsyncSessionLocal() as db:
                result = await view_symbol_tool(db, **tool_args)
        elif tool_name == "search_components":
            from mcp_tools.tools import search_components_tool
            async with AsyncSessionLocal() as db:
                result = await search_components_tool(db, **tool_args)
        elif tool_name == "design_schematic":
            from mcp_tools.tools import design_schematic_tool
            async with AsyncSessionLocal() as db:
                result = await design_schematic_tool(db, **tool_args)
        elif tool_name == "edit_schematic":
            from mcp_tools.edit_tools import edit_schematic_tool
            async with AsyncSessionLocal() as db:
                result = await edit_schematic_tool(db, **tool_args)
        elif tool_name == "design_symbol":
            from mcp_tools.tools import design_symbol_tool
            result = await design_symbol_tool(**tool_args)
        elif tool_name == "edit_symbol":
            from mcp_tools.edit_tools import edit_symbol_tool
            async with AsyncSessionLocal() as db:
                result = await edit_symbol_tool(db, **tool_args)
        elif tool_name == "create_project":
            from mcp_tools.project_tools import create_project_tool
            async with AsyncSessionLocal() as db:
                result = await create_project_tool(db, **tool_args)
        elif tool_name == "list_projects":
            from mcp_tools.project_tools import list_projects_tool
            async with AsyncSessionLocal() as db:
                result = await list_projects_tool(db, **tool_args)
        elif tool_name == "get_project_contents":
            from mcp_tools.project_tools import get_project_contents_tool
            async with AsyncSessionLocal() as db:
                result = await get_project_contents_tool(db, **tool_args)
        else:
            return {
                "jsonrpc": "2.0",
                "id": body.get("id"),
                "error": {"code": -32601, "message": f"Unknown tool: {tool_name}"}
            }
        
        # Format response using OpenAI Apps SDK widget protocol
        content = []
        structured_content = {}
        meta = {}
        
        # Include HTML widget content inline if available
        if isinstance(result, dict) and result.get("widget_url"):
            # Try to read and embed the widget HTML directly
            try:
                widget_url = result["widget_url"]
                # Extract path from URL
                from urllib.parse import urlparse
                from settings import settings
                public_base = (settings.public_base_url or "").rstrip("/")
                
                if widget_url.startswith(public_base):
                    widget_path = widget_url[len(public_base):]
                else:
                    widget_path = urlparse(widget_url).path
                
                # Read widget HTML file
                import os
                widget_path = widget_path.lstrip("/")
                file_path = os.path.join(os.path.dirname(__file__), "..", widget_path.split("?")[0])
                
                if os.path.exists(file_path):
                    with open(file_path, 'r', encoding='utf-8') as f:
                        widget_html = f.read()
                    
                    # Embed widget as HTML content
                    content.append({
                        "type": "text",
                        "text": f"```html\n{widget_html}\n```",
                        "mimeType": "text/html"
                    })
            except Exception as e:
                import logging
                logger = logging.getLogger(__name__)
                logger.warning(f"Could not embed widget HTML: {str(e)}")
        
        # Always include text summary
        content.append({
            "type": "text",
            "text": result.get("summary", json.dumps(result, indent=2))
        })
        
        # If widget_url exists, determine which widget template to use
        if isinstance(result, dict) and result.get("widget_url"):
            # Determine widget type based on result structure
            is_symbol = "kicad_sym" in result or ("canvas_json" in result and "units" in result.get("canvas_json", {}))
            
            # Use ui:// scheme for widget URIs (OpenAI Apps SDK requirement)
            widget_uri = "ui://widget/symbol-viewer.html" if is_symbol else "ui://widget/schematic-viewer.html"
            
            # Add outputTemplate to _meta for widget rendering
            meta["openai/outputTemplate"] = widget_uri
            meta["openai/toolInvocation/invoking"] = "Loading circuit..."
            meta["openai/toolInvocation/invoked"] = "Circuit loaded"
            
            # Add canvas_json as structured content for widget data binding
            if result.get("canvas_json"):
                structured_content = result["canvas_json"]

        response = {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "result": {
                "content": content
            }
        }
        
        # Add optional fields if present
        if structured_content:
            response["result"]["structuredContent"] = structured_content
        if meta:
            response["result"]["_meta"] = meta
        
        # Log the response we're sending
        logger.info(f"=== MCP Response ===")
        logger.info(f"Tool result type: {type(result).__name__}")
        logger.info(f"Tool result keys: {list(result.keys()) if isinstance(result, dict) else 'N/A'}")
        logger.info(f"Response preview: {json.dumps(response, indent=2)[:1500]}")
        logger.info(f"Content items: {len(content)}")
        if isinstance(result, dict) and result.get("widget_url"):
            logger.info(f"Widget URL included: {result['widget_url']}")
        logger.info(f"Full response: {json.dumps(response)[:2000]}")
        
        return response
    except Exception as e:
        import traceback
        logger.error(f"Error executing tool {tool_name}: {str(e)}")
        logger.error(traceback.format_exc())
        return {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "error": {
                "code": -32603,
                "message": str(e),
                "data": {"traceback": traceback.format_exc()}
            }
        }

