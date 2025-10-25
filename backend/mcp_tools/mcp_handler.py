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
        
        # Handle different MCP methods
        if method == "initialize":
            return _handle_initialize(body)
        elif method == "prompts/list":
            return _handle_prompts_list(body)
        elif method == "prompts/get":
            return _handle_prompt_get(body)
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


def _handle_tools_list(body: Dict[str, Any]) -> Dict[str, Any]:
    """Handle tools/list request - return all available tools."""
    return {
        "jsonrpc": "2.0",
        "id": body.get("id"),
        "result": {
            "tools": [
                {
                    "name": "get_design_instructions",
                    "description": "⚠️ MANDATORY: Call this FIRST before any design task! Returns the complete canvas JSON schemas and conventions you MUST follow for schematics and symbols. Without these instructions, you will generate incorrect data structures.",
                    "inputSchema": {
                        "type": "object",
                        "properties": {}
                    }
                },
                {
                    "name": "render_schematic_canvas",
                    "description": "Render a schematic canvas for visual preview. Use this to show the user what their circuit looks like without generating KiCad files yet.",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object", "description": "Canvas data to visualize"}
                        },
                        "required": ["canvas_json"]
                    }
                },
                {
                    "name": "render_symbol_canvas",
                    "description": "Render a symbol canvas for visual preview. Use this to show the user what their symbol looks like.",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object", "description": "Symbol canvas to visualize"}
                        },
                        "required": ["canvas_json"]
                    }
                },
                {
                    "name": "search_components",
                    "description": "Search component library for parts to use in circuit design",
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
                    "name": "design_schematic",
                    "description": "Design a circuit schematic and generate KiCad file. ⚠️ PREREQUISITE: Call get_design_instructions first! You must use the exact canvas JSON schema with objects array containing type:'component', type:'wire', etc.",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object", "description": "Circuit design with components and wires"},
                            "page_size": {"type": "string"}
                        },
                        "required": ["canvas_json"]
                    }
                },
                {
                    "name": "design_symbol",
                    "description": "Design a component symbol and generate KiCad file. ⚠️ PREREQUISITE: Call get_design_instructions first! You must use the exact canvas JSON schema with units array containing shapes and pins.",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object", "description": "Symbol design with shapes and pins"},
                            "symbol_name": {"type": "string"},
                            "reference": {"type": "string"}
                        },
                        "required": ["canvas_json", "symbol_name"]
                    }
                },
                {
                    "name": "validate_circuit",
                    "description": "Validate circuit design for electrical rule violations (ERC)",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object"}
                        },
                        "required": ["canvas_json"]
                    }
                },
                {
                    "name": "suggest_improvements",
                    "description": "Suggest improvements for circuit design (power integrity, signal integrity, layout)",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object"},
                            "focus": {"type": "string", "enum": ["power", "signal_integrity", "cost", "size"]}
                        },
                        "required": ["canvas_json"]
                    }
                },
                {
                    "name": "explain_design",
                    "description": "Explain what a circuit does and how it works",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "canvas_json": {"type": "object"}
                        },
                        "required": ["canvas_json"]
                    }
                },
                {
                    "name": "calculate_values",
                    "description": "Calculate component values for common circuits (voltage dividers, filters, gain stages)",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "circuit_type": {"type": "string", "enum": ["voltage_divider", "rc_filter", "non_inverting_gain"]},
                            "parameters": {"type": "object"}
                        },
                        "required": ["circuit_type", "parameters"]
                    }
                },
                {
                    "name": "create_project",
                    "description": "Create a new project to organize circuit designs",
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
                    "description": "List all projects",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "limit": {"type": "number"}
                        }
                    }
                },
                {
                    "name": "save_schematic",
                    "description": "Save a designed schematic to a project",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "project_id": {"type": "string"},
                            "name": {"type": "string"},
                            "canvas_json": {"type": "object"},
                            "kicad_sch": {"type": "string"}
                        },
                        "required": ["project_id", "name", "canvas_json", "kicad_sch"]
                    }
                },
                {
                    "name": "save_symbol",
                    "description": "Save a designed symbol to a project",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "project_id": {"type": "string"},
                            "symbol_name": {"type": "string"},
                            "canvas_json": {"type": "object"},
                            "kicad_sym": {"type": "string"},
                            "reference": {"type": "string"}
                        },
                        "required": ["project_id", "symbol_name", "canvas_json", "kicad_sym"]
                    }
                },
                {
                    "name": "get_project_contents",
                    "description": "Get all schematics and symbols in a project",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "project_id": {"type": "string"}
                        },
                        "required": ["project_id"]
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
        if tool_name == "get_design_instructions":
            from mcp_tools.instruction_tools import get_design_instructions_tool
            result = await get_design_instructions_tool()
        elif tool_name == "render_schematic_canvas":
            from mcp_tools.instruction_tools import render_schematic_canvas_tool
            result = await render_schematic_canvas_tool(**tool_args)
        elif tool_name == "render_symbol_canvas":
            from mcp_tools.instruction_tools import render_symbol_canvas_tool
            result = await render_symbol_canvas_tool(**tool_args)
        elif tool_name == "search_components":
            from mcp_tools.tools import search_components_tool
            async with AsyncSessionLocal() as db:
                result = await search_components_tool(db, **tool_args)
        elif tool_name == "design_schematic":
            from mcp_tools.tools import design_schematic_tool
            async with AsyncSessionLocal() as db:
                result = await design_schematic_tool(db, **tool_args)
        elif tool_name == "design_symbol":
            from mcp_tools.tools import design_symbol_tool
            result = await design_symbol_tool(**tool_args)
        elif tool_name == "validate_circuit":
            from mcp_tools.engineering_tools import validate_circuit_tool
            result = await validate_circuit_tool(**tool_args)
        elif tool_name == "suggest_improvements":
            from mcp_tools.engineering_tools import suggest_improvements_tool
            result = await suggest_improvements_tool(**tool_args)
        elif tool_name == "explain_design":
            from mcp_tools.engineering_tools import explain_design_tool
            result = await explain_design_tool(**tool_args)
        elif tool_name == "calculate_values":
            from mcp_tools.engineering_tools import calculate_values_tool
            result = await calculate_values_tool(**tool_args)
        elif tool_name == "create_project":
            from mcp_tools.project_tools import create_project_tool
            async with AsyncSessionLocal() as db:
                result = await create_project_tool(db, **tool_args)
        elif tool_name == "list_projects":
            from mcp_tools.project_tools import list_projects_tool
            async with AsyncSessionLocal() as db:
                result = await list_projects_tool(db, **tool_args)
        elif tool_name == "save_schematic":
            from mcp_tools.project_tools import save_schematic_to_project_tool
            async with AsyncSessionLocal() as db:
                result = await save_schematic_to_project_tool(db, **tool_args)
        elif tool_name == "save_symbol":
            from mcp_tools.project_tools import save_symbol_to_project_tool
            async with AsyncSessionLocal() as db:
                result = await save_symbol_to_project_tool(db, **tool_args)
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
        
        # Format response – include widget resource if available and absolute URL
        content = []
        try:
            from settings import settings as app_settings
            public_base = (app_settings.public_base_url or "").rstrip("/")
        except Exception:
            public_base = ""

        if isinstance(result, dict) and result.get("widget_url"):
            widget_url = result["widget_url"]
            if widget_url.startswith("/") and public_base:
                widget_url = f"{public_base}{widget_url}"

            content.append({
                "type": "resource",
                "resource": {
                    "uri": widget_url,
                    "mimeType": "text/html",
                    "text": result.get("summary", "")
                }
            })

        # Always include the JSON as text for transparency
        content.append({
            "type": "text",
            "text": json.dumps(result, indent=2)
        })

        response = {
            "jsonrpc": "2.0",
            "id": body.get("id"),
            "result": {
                "content": content
            }
        }
        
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

