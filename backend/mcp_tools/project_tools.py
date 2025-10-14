"""
Project management tools for organizing circuit designs.
"""
from typing import Dict, List, Optional, Any
from sqlalchemy.ext.asyncio import AsyncSession
from db.ops.project_ops import ProjectOps
from db.ops.schematic_ops import SchematicOps
from db.ops.component_ops import ComponentOps


async def create_project_tool(
    db: AsyncSession,
    name: str,
    description: Optional[str] = None
) -> Dict[str, Any]:
    """
    Create a new project to organize circuit designs.
    
    Args:
        db: Database session
        name: Project name
        description: Optional project description
    
    Returns:
        {"project_id": str, "name": str, "success": bool}
    """
    try:
        project = await ProjectOps.create(
            db,
            name=name,
            description=description or f"Project: {name}"
        )
        await db.commit()
        
        return {
            "project_id": str(project.id),
            "name": project.name,
            "description": project.description,
            "summary": f"Created project '{name}'",
            "success": True
        }
    except Exception as e:
        await db.rollback()
        return {
            "project_id": None,
            "summary": f"Error creating project: {str(e)}",
            "success": False,
            "error": str(e)
        }


async def list_projects_tool(
    db: AsyncSession,
    limit: int = 20
) -> Dict[str, Any]:
    """
    List all projects.
    
    Args:
        db: Database session
        limit: Max projects to return
    
    Returns:
        {"projects": list, "count": int, "success": bool}
    """
    try:
        projects = await ProjectOps.get_all(db, limit=limit)
        
        project_list = [
            {
                "id": str(p.id),
                "name": p.name,
                "description": p.description,
                "status": p.status,
                "created_at": p.created_at.isoformat() if p.created_at else None
            }
            for p in projects
        ]
        
        return {
            "projects": project_list,
            "count": len(project_list),
            "summary": f"Found {len(project_list)} projects",
            "success": True
        }
    except Exception as e:
        return {
            "projects": [],
            "count": 0,
            "summary": f"Error listing projects: {str(e)}",
            "success": False,
            "error": str(e)
        }


async def save_schematic_to_project_tool(
    db: AsyncSession,
    project_id: str,
    name: str,
    canvas_json: Dict[str, Any],
    kicad_sch: str
) -> Dict[str, Any]:
    """
    Save a designed schematic to a project.
    
    Args:
        db: Database session
        project_id: Project to save to
        name: Schematic name
        canvas_json: Circuit design canvas
        kicad_sch: Generated KiCad schematic content
    
    Returns:
        {"schematic_id": str, "success": bool}
    """
    try:
        # Verify project exists
        project = await ProjectOps.get_by_id(db, project_id)
        if not project:
            return {
                "schematic_id": None,
                "summary": f"Project {project_id} not found",
                "success": False,
                "error": "Project not found"
            }
        
        # Create schematic record
        schematic = await SchematicOps.create(
            db,
            project_id=project_id,
            name=name,
            cached_data=canvas_json,
            page_size=canvas_json.get('metadata', {}).get('page_size', 'A4')
        )
        
        # TODO: Upload kicad_sch to S3 and update s3_file_path
        # For now, just store in cached_data
        
        await db.commit()
        
        return {
            "schematic_id": str(schematic.id),
            "name": schematic.name,
            "project_id": project_id,
            "summary": f"Saved schematic '{name}' to project '{project.name}'",
            "success": True
        }
    except Exception as e:
        await db.rollback()
        return {
            "schematic_id": None,
            "summary": f"Error saving schematic: {str(e)}",
            "success": False,
            "error": str(e)
        }


async def save_symbol_to_project_tool(
    db: AsyncSession,
    project_id: str,
    symbol_name: str,
    canvas_json: Dict[str, Any],
    kicad_sym: str,
    reference: str = "U"
) -> Dict[str, Any]:
    """
    Save a designed symbol to a project.
    
    Args:
        db: Database session
        project_id: Project to save to
        symbol_name: Symbol name
        canvas_json: Symbol design canvas
        kicad_sym: Generated KiCad symbol content
        reference: Reference prefix
    
    Returns:
        {"component_id": str, "success": bool}
    """
    try:
        # Verify project exists
        project = await ProjectOps.get_by_id(db, project_id)
        if not project:
            return {
                "component_id": None,
                "summary": f"Project {project_id} not found",
                "success": False,
                "error": "Project not found"
            }
        
        # Create component record
        component = await ComponentOps.create(
            db,
            name=symbol_name,
            symbol_name=symbol_name,
            reference_prefix=reference,
            library_name=f"Project_{project.name}",
            symbol_data=kicad_sym,
            description=f"Custom symbol for project {project.name}"
        )
        
        # TODO: Upload kicad_sym to S3
        
        await db.commit()
        
        return {
            "component_id": str(component.id),
            "symbol_name": symbol_name,
            "project_id": project_id,
            "summary": f"Saved symbol '{symbol_name}' to project '{project.name}'",
            "success": True
        }
    except Exception as e:
        await db.rollback()
        return {
            "component_id": None,
            "summary": f"Error saving symbol: {str(e)}",
            "success": False,
            "error": str(e)
        }


async def get_project_contents_tool(
    db: AsyncSession,
    project_id: str
) -> Dict[str, Any]:
    """
    Get all schematics and symbols in a project.
    
    Args:
        db: Database session
        project_id: Project ID
    
    Returns:
        {"project": dict, "schematics": list, "symbols": list, "success": bool}
    """
    try:
        project = await ProjectOps.get_by_id(db, project_id)
        if not project:
            return {
                "project": None,
                "schematics": [],
                "symbols": [],
                "summary": f"Project {project_id} not found",
                "success": False
            }
        
        # Get schematics
        schematics = await SchematicOps.get_by_project(db, project_id)
        schematic_list = [
            {
                "id": str(s.id),
                "name": s.name,
                "page_size": s.page_size,
                "version": s.version,
                "created_at": s.created_at.isoformat() if s.created_at else None
            }
            for s in schematics
        ]
        
        # Get project-specific symbols (components with this project's library)
        symbols = await ComponentOps.search(
            db,
            search_term="",
            library_name=f"Project_{project.name}",
            limit=100
        )
        symbol_list = [
            {
                "id": str(c.id),
                "name": c.name,
                "reference_prefix": c.reference_prefix
            }
            for c in symbols
        ]
        
        return {
            "project": {
                "id": str(project.id),
                "name": project.name,
                "description": project.description,
                "status": project.status
            },
            "schematics": schematic_list,
            "symbols": symbol_list,
            "summary": f"Project '{project.name}' has {len(schematic_list)} schematics and {len(symbol_list)} symbols",
            "success": True
        }
    except Exception as e:
        return {
            "project": None,
            "schematics": [],
            "symbols": [],
            "summary": f"Error getting project contents: {str(e)}",
            "success": False,
            "error": str(e)
        }

