"""
MCP Server setup for ChatGPT Apps SDK integration.
Defines prompts and tools, exposes via FastMCP.
"""
from fastmcp import FastMCP
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Dict, Optional, Any

from mcp_tools.prompts import SCHEMATIC_DESIGN_INSTRUCTIONS, SYMBOL_DESIGN_INSTRUCTIONS
from mcp_tools.tools import (
    search_components_tool,
    design_schematic_tool,
    design_symbol_tool
)
from mcp_tools.engineering_tools import (
    validate_circuit_tool,
    suggest_improvements_tool,
    explain_design_tool,
    calculate_values_tool
)
from mcp_tools.project_tools import (
    create_project_tool,
    list_projects_tool,
    save_schematic_to_project_tool,
    save_symbol_to_project_tool,
    get_project_contents_tool
)

# Create MCP server instance
mcp = FastMCP(name="CognizEDA")


# ============================================================================
# MCP PROMPTS — Instruct ChatGPT on our schemas
# ============================================================================

@mcp.prompt()
def schematic_design_instructions() -> str:
    """System instructions for ChatGPT when designing schematics."""
    return SCHEMATIC_DESIGN_INSTRUCTIONS


@mcp.prompt()
def symbol_design_instructions() -> str:
    """System instructions for ChatGPT when designing symbols."""
    return SYMBOL_DESIGN_INSTRUCTIONS


# ============================================================================
# MCP TOOLS — Wrapped with dependency injection
# ============================================================================

# We need to inject db session from FastAPI context
# FastMCP tools are sync by default, but we can make them async
# The trick: we'll pass db via context when mounting

def create_mcp_tools(get_db_session):
    """
    Create MCP tool wrappers with database session injection.
    
    Args:
        get_db_session: Async callable that returns AsyncSession
    """
    
    @mcp.tool()
    async def search_components(
        query: Optional[str] = None,
        library_name: Optional[str] = None,
        component_type: Optional[str] = None,
        limit: int = 20
    ) -> Dict[str, Any]:
        """
        Search the component library for parts to use in schematics.
        
        Args:
            query: Search term (e.g., "op-amp", "resistor", "LM358")
            library_name: Filter by KiCad library (e.g., "Device", "Amplifier")
            component_type: Filter by type (resistor, capacitor, ic, etc.)
            limit: Max results (default 20)
        
        Returns:
            {"components": [{id, name, description, reference_prefix, library_name}]}
        """
        async with get_db_session() as db:
            return await search_components_tool(
                db=db,
                query=query,
                library_name=library_name,
                component_type=component_type,
                limit=limit
            )
    
    @mcp.tool()
    async def design_schematic(
        canvas_json: Dict[str, Any],
        page_size: str = "A4"
    ) -> Dict[str, Any]:
        """
        Design a circuit schematic and generate KiCad file.
        ChatGPT designs the circuit based on requirements and provides canvas JSON.
        
        Args:
            canvas_json: Canvas data with objects array (designed by ChatGPT)
            page_size: Paper size (A4, A3, Letter, etc.)
        
        Returns:
            {
                "kicad_sch": str (S-expression content),
                "canvas_json": dict,
                "summary": str
            }
        """
        async with get_db_session() as db:
            return await design_schematic_tool(
                db=db,
                canvas_json=canvas_json,
                page_size=page_size
            )
    
    @mcp.tool()
    async def design_symbol(
        canvas_json: Dict[str, Any],
        symbol_name: str,
        reference: str = "U"
    ) -> Dict[str, Any]:
        """
        Design a component symbol and generate KiCad file.
        ChatGPT designs the symbol based on datasheet/requirements.
        
        Args:
            canvas_json: Symbol canvas with units, shapes, pins (designed by ChatGPT)
            symbol_name: Name for the symbol
            reference: Reference designator prefix (U, R, C, etc.)
        
        Returns:
            {
                "kicad_sym": str (S-expression content),
                "canvas_json": dict,
                "summary": str
            }
        """
        return await design_symbol_tool(
            canvas_json=canvas_json,
            symbol_name=symbol_name,
            reference=reference
        )
    
    @mcp.tool()
    async def validate_circuit(canvas_json: Dict[str, Any]) -> Dict[str, Any]:
        """
        Validate circuit design for electrical rule violations (ERC).
        
        Args:
            canvas_json: Circuit design to validate
        
        Returns:
            {"valid": bool, "errors": list, "warnings": list}
        """
        return await validate_circuit_tool(canvas_json)
    
    @mcp.tool()
    async def suggest_improvements(
        canvas_json: Dict[str, Any],
        focus: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Suggest improvements for circuit design.
        
        Args:
            canvas_json: Circuit to analyze
            focus: Optional focus (power, signal_integrity, cost, size)
        
        Returns:
            {"suggestions": list, "summary": str}
        """
        return await suggest_improvements_tool(canvas_json, focus)
    
    @mcp.tool()
    async def explain_design(canvas_json: Dict[str, Any]) -> Dict[str, Any]:
        """
        Explain what a circuit does and how it works.
        
        Args:
            canvas_json: Circuit to explain
        
        Returns:
            {"explanation": str, "components_used": list, "circuit_type": str}
        """
        return await explain_design_tool(canvas_json)
    
    @mcp.tool()
    async def calculate_values(
        circuit_type: str,
        parameters: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Calculate component values for common circuits.
        
        Args:
            circuit_type: voltage_divider, rc_filter, non_inverting_gain, etc.
            parameters: Circuit parameters (vin, vout, gain, frequency, etc.)
        
        Returns:
            {"calculated_values": dict, "formulas_used": list}
        """
        return await calculate_values_tool(circuit_type, parameters)
    
    @mcp.tool()
    async def create_project(name: str, description: Optional[str] = None) -> Dict[str, Any]:
        """
        Create a new project to organize designs.
        
        Args:
            name: Project name
            description: Optional project description
        
        Returns:
            {"project_id": str, "name": str}
        """
        async with get_db_session() as db:
            return await create_project_tool(db, name, description)
    
    @mcp.tool()
    async def list_projects(limit: int = 20) -> Dict[str, Any]:
        """
        List all projects.
        
        Args:
            limit: Max projects to return
        
        Returns:
            {"projects": list, "count": int}
        """
        async with get_db_session() as db:
            return await list_projects_tool(db, limit)
    
    @mcp.tool()
    async def save_schematic(
        project_id: str,
        name: str,
        canvas_json: Dict[str, Any],
        kicad_sch: str
    ) -> Dict[str, Any]:
        """
        Save a designed schematic to a project.
        
        Args:
            project_id: Project ID
            name: Schematic name
            canvas_json: Circuit design
            kicad_sch: Generated KiCad content
        
        Returns:
            {"schematic_id": str}
        """
        async with get_db_session() as db:
            return await save_schematic_to_project_tool(db, project_id, name, canvas_json, kicad_sch)
    
    @mcp.tool()
    async def save_symbol(
        project_id: str,
        symbol_name: str,
        canvas_json: Dict[str, Any],
        kicad_sym: str,
        reference: str = "U"
    ) -> Dict[str, Any]:
        """
        Save a designed symbol to a project.
        
        Args:
            project_id: Project ID
            symbol_name: Symbol name
            canvas_json: Symbol design
            kicad_sym: Generated KiCad content
            reference: Reference prefix
        
        Returns:
            {"component_id": str}
        """
        async with get_db_session() as db:
            return await save_symbol_to_project_tool(db, project_id, symbol_name, canvas_json, kicad_sym, reference)
    
    @mcp.tool()
    async def get_project_contents(project_id: str) -> Dict[str, Any]:
        """
        Get all schematics and symbols in a project.
        
        Args:
            project_id: Project ID
        
        Returns:
            {"project": dict, "schematics": list, "symbols": list}
        """
        async with get_db_session() as db:
            return await get_project_contents_tool(db, project_id)


def get_mcp_server():
    """Get the configured MCP server instance."""
    return mcp

