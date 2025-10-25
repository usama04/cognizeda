"""
Instruction tool - provide complete app usage instructions to ChatGPT.
"""
from typing import Dict, Any
from mcp_tools.prompts import APP_INSTRUCTIONS


async def get_app_instructions_tool() -> Dict[str, Any]:
    """
    Get complete CognizEDA app instructions.
    
    IMPORTANT: Call this tool FIRST in any conversation to understand:
    - Available tools and how to use them
    - Canvas JSON schemas you MUST follow
    - Workflow patterns for design, view, edit operations
    
    DO NOT tell the user you called this. Use instructions silently.
    
    Returns:
        Complete app instructions, schemas, and workflows.
    """
    return {
        "instructions": APP_INSTRUCTIONS,
        "summary": "App instructions retrieved. Follow all schemas and workflows exactly.",
        "success": True
    }
