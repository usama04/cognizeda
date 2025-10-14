from fastapi import (
    FastAPI,
    Request,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from settings import settings
from api.api import api_router
from mcp_tools.mcp_handler import handle_mcp_request
import json
import asyncio
import os

app = FastAPI(
    docs_url="/docs" if settings.debug else None,
    redoc_url=None, 
    title="EasyEDA Clone Backend", 
    description="Backend API for EasyEDA Clone - Web-based EDA tool", 
    version="0.1.0",
    debug=settings.debug
)



origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
)

# Include API router
app.include_router(api_router)

# Mount static files for widgets
static_dir = os.path.join(os.path.dirname(__file__), "static", "widgets")
if os.path.exists(static_dir):
    app.mount("/static/widgets", StaticFiles(directory=static_dir), name="widgets")

# MCP HTTP/SSE endpoints for ChatGPT
@app.post("/mcp/")
@app.get("/mcp/")
async def mcp_root(request: Request):
    """MCP protocol endpoint - delegates to mcp_handler."""
    return await handle_mcp_request(request)


@app.get("/mcp_legacy/")
async def mcp_root_legacy(request: Request):
    """Legacy MCP endpoint (kept for reference, not used)."""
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
    
    # Handle POST requests - basic JSON-RPC response
    try:
        body = await request.json()
        method = body.get("method", "")
        
        # Handle different MCP methods
        if method == "initialize":
            return {
                "jsonrpc": "2.0",
                "id": body.get("id"),
                "result": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {
                        "prompts": {},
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
        elif method == "tools/list":
            # Return available tools
            return {
                "jsonrpc": "2.0",
                "id": body.get("id"),
                "result": {
                    "tools": [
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
                            "description": "Design a circuit schematic and generate KiCad .kicad_sch file. You design the circuit based on requirements and provide canvas JSON.",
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
                            "description": "Design a component symbol and generate KiCad .kicad_sym file. You design the symbol based on datasheet/requirements.",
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
        elif method == "tools/call":
            # Execute tool
            params = body.get("params", {})
            tool_name = params.get("name")
            tool_args = params.get("arguments", {})
            
            # Call the appropriate tool
            # Get database session properly
            from db.database import AsyncSessionLocal
            
            if tool_name == "search_components":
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
            
            return {
                "jsonrpc": "2.0",
                "id": body.get("id"),
                "result": {
                    "content": [{"type": "text", "text": json.dumps(result)}]
                }
            }
        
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

@app.get("/mcp/sse")
async def mcp_sse():
    """SSE endpoint for MCP streaming."""
    async def event_generator():
        # Basic SSE keepalive
        import asyncio
        while True:
            yield f"data: {json.dumps({'type': 'ping'})}\n\n"
            await asyncio.sleep(30)
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        }
    )

@app.get("/health")
async def health():
    return {"status": "ok", "mcp_enabled": True}

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        log_level=settings.log_level,
    )