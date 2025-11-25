"""Business logic for CognizEDA MCP tools."""

from __future__ import annotations

from typing import Any, Dict

from app.core.helpers import (
    encode_downloaded_file,
    get_eda_client,
    run_blocking,
    serialize_model,
    serialize_model_list,
)
from app.services import eda_client


# ============================================================================
# Project handlers
# ============================================================================

async def handle_create_project(args: Dict[str, Any]) -> Dict[str, Any]:
    payload = eda_client.ProjectCreate(**args)

    def _work():
        with get_eda_client() as client:
            created = client.projects.create(payload)
            return {"project": serialize_model(created)}

    return await run_blocking(_work)


async def handle_list_projects(args: Dict[str, Any]) -> Dict[str, Any]:
    status = args.get("status", "active")
    limit = args.get("limit", 20)
    offset = args.get("offset", 0)

    def _work():
        with get_eda_client() as client:
            projects = client.projects.list(status=status, limit=limit, offset=offset)
            return {
                "status": status,
                "limit": limit,
                "offset": offset,
                "count": len(projects),
                "projects": serialize_model_list(projects),
            }

    return await run_blocking(_work)


async def handle_get_project(args: Dict[str, Any]) -> Dict[str, Any]:
    project_id = args["project_id"]

    def _work():
        with get_eda_client() as client:
            project = client.projects.get(project_id)
            return {"project": serialize_model(project)}

    return await run_blocking(_work)


async def handle_get_project_full(args: Dict[str, Any]) -> Dict[str, Any]:
    project_id = args["project_id"]

    def _work():
        with get_eda_client() as client:
            project = client.projects.get_full(project_id)
            return {"project": serialize_model(project)}

    return await run_blocking(_work)


async def handle_update_project(args: Dict[str, Any]) -> Dict[str, Any]:
    project_id = args["project_id"]
    payload = eda_client.ProjectUpdate(**{k: v for k, v in args.items() if k != "project_id"})

    def _work():
        with get_eda_client() as client:
            updated = client.projects.update(project_id, payload)
            return {"project": serialize_model(updated)}

    return await run_blocking(_work)


async def handle_delete_project(args: Dict[str, Any]) -> Dict[str, Any]:
    project_id = args["project_id"]

    def _work():
        with get_eda_client() as client:
            client.projects.delete(project_id)
            return {"status": "deleted", "project_id": project_id}

    return await run_blocking(_work)


# ============================================================================
# Schematic handlers
# ============================================================================

async def handle_create_schematic(args: Dict[str, Any]) -> Dict[str, Any]:
    payload = eda_client.SchematicCreate(**args)

    def _work():
        with get_eda_client() as client:
            schematic = client.schematics.create(payload)
            return {"schematic": serialize_model(schematic)}

    return await run_blocking(_work)


async def handle_list_project_schematics(args: Dict[str, Any]) -> Dict[str, Any]:
    project_id = args["project_id"]

    def _work():
        with get_eda_client() as client:
            schematics = client.schematics.list_for_project(project_id)
            return {
                "project_id": project_id,
                "count": len(schematics),
                "schematics": serialize_model_list(schematics),
            }

    return await run_blocking(_work)


async def handle_get_schematic(args: Dict[str, Any]) -> Dict[str, Any]:
    schematic_id = args["schematic_id"]

    def _work():
        with get_eda_client() as client:
            schematic = client.schematics.get(schematic_id)
            return {"schematic": serialize_model(schematic)}

    return await run_blocking(_work)


async def handle_update_schematic(args: Dict[str, Any]) -> Dict[str, Any]:
    schematic_id = args["schematic_id"]
    payload = eda_client.SchematicUpdate(**{k: v for k, v in args.items() if k != "schematic_id"})

    def _work():
        with get_eda_client() as client:
            schematic = client.schematics.update(schematic_id, payload)
            return {"schematic": serialize_model(schematic)}

    return await run_blocking(_work)


async def handle_delete_schematic(args: Dict[str, Any]) -> Dict[str, Any]:
    schematic_id = args["schematic_id"]

    def _work():
        with get_eda_client() as client:
            client.schematics.delete(schematic_id)
            return {"status": "deleted", "schematic_id": schematic_id}

    return await run_blocking(_work)


async def handle_get_schematic_hierarchy(args: Dict[str, Any]) -> Dict[str, Any]:
    schematic_id = args["schematic_id"]

    def _work():
        with get_eda_client() as client:
            hierarchy = client.schematics.hierarchy(schematic_id)
            return {"schematic_id": schematic_id, "hierarchy": hierarchy}

    return await run_blocking(_work)


async def handle_update_schematic_from_canvas(args: Dict[str, Any]) -> Dict[str, Any]:
    schematic_id = args["schematic_id"]
    canvas_data = args["canvas_data"]
    payload = eda_client.CanvasUpdateRequest(**canvas_data)

    def _work():
        with get_eda_client() as client:
            schematic = client.schematics.update_from_canvas(schematic_id, payload)
            return {"schematic": serialize_model(schematic)}

    return await run_blocking(_work)


async def handle_download_schematic(args: Dict[str, Any]) -> Dict[str, Any]:
    schematic_id = args["schematic_id"]

    def _work():
        with get_eda_client() as client:
            download = client.schematics.download(schematic_id)
            return {"schematic_id": schematic_id, "download": serialize_model(download)}

    return await run_blocking(_work)


# ============================================================================
# Symbol handlers
# ============================================================================

async def handle_generate_symbol(args: Dict[str, Any]) -> Dict[str, Any]:
    payload = eda_client.SymbolGenerateRequest(**args)

    def _work():
        with get_eda_client() as client:
            result = client.symbols.generate(payload)
            return {"symbol": serialize_model(result)}

    return await run_blocking(_work)


async def handle_download_symbol(args: Dict[str, Any]) -> Dict[str, Any]:
    component_id = args["component_id"]
    encoding = args.get("encoding", "base64")

    def _work():
        with get_eda_client() as client:
            download = client.components.download(component_id)
            return {
                "component_id": component_id,
                "symbol_file": encode_downloaded_file(download, encoding=encoding),
            }

    return await run_blocking(_work)


# ============================================================================
# Component handlers
# ============================================================================

async def handle_component_search(args: Dict[str, Any]) -> Dict[str, Any]:
    params = eda_client.ComponentSearchParams(
        query=args.get("query"),
        library_name=args.get("library_name"),
        component_type=args.get("component_type"),
        tags=args.get("tags"),
        is_active=args.get("is_active", True),
        is_verified=args.get("is_verified"),
        limit=args.get("limit", 50),
        offset=args.get("offset", 0),
    )

    def _work():
        with get_eda_client() as client:
            components = client.components.search(params=params)
            return {
                "total": len(components),
                "limit": params.limit,
                "offset": params.offset,
                "components": serialize_model_list(components),
            }

    return await run_blocking(_work)


async def handle_suggested_component(args: Dict[str, Any]) -> Dict[str, Any]:
    query = args["query"]
    limit = args.get("limit", 5)

    def _work():
        with get_eda_client() as client:
            suggestions = client.components.search_suggestions(query=query, limit=limit)
            return {"query": query, "suggestions": suggestions}

    return await run_blocking(_work)


async def handle_download_component(args: Dict[str, Any]) -> Dict[str, Any]:
    component_id = args["component_id"]
    encoding = args.get("encoding", "base64")

    def _work():
        with get_eda_client() as client:
            download = client.components.download(component_id)
            return {
                "component_id": component_id,
                "component_file": encode_downloaded_file(download, encoding=encoding),
            }

    return await run_blocking(_work)
