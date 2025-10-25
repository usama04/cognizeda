"""
Instruction tool - provide all schema and usage instructions to ChatGPT.
"""
from typing import Dict, Any
from mcp_tools.prompts import SCHEMATIC_DESIGN_INSTRUCTIONS, SYMBOL_DESIGN_INSTRUCTIONS


async def get_design_instructions_tool() -> Dict[str, Any]:
    """
    Get complete design instructions and schemas for CognizEDA.
    
    IMPORTANT: You MUST call this tool FIRST before using any design tools.
    This returns the required canvas JSON schemas and conventions you must follow.
    
    Returns:
        Complete instructions for schematic and symbol design.
    """
    return {
        "instructions": {
            "schematic_design": SCHEMATIC_DESIGN_INSTRUCTIONS,
            "symbol_design": SYMBOL_DESIGN_INSTRUCTIONS
        },
        "summary": "Design instructions retrieved. Follow these schemas exactly when calling design_schematic or design_symbol tools.",
        "success": True
    }

