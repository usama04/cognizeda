"""Business logic for CognizEDA MCP tools."""

from __future__ import annotations

import logging
import re
import uuid
from typing import Any, Dict

from app.core.helpers import (
    encode_downloaded_file,
    get_eda_client,
    run_blocking,
    serialize_model,
    serialize_model_list,
)
from app.services import eda_client

logger = logging.getLogger(__name__)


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
    """Get schematic with data formatted for schematic-viewer widget."""
    schematic_id = args["schematic_id"]

    def _work():
        # Cache for resolved parent symbols
        parent_symbol_cache: Dict[str, str] = {}

        def resolve_extended_symbol(symbol_data: str, library_name: str, client) -> str:
            """Resolve extended symbol to get parent's graphical data."""
            if not symbol_data or not isinstance(symbol_data, str):
                return symbol_data

            # Check if this is an extended symbol
            extends_match = re.search(r'\(extends\s+"([^"]+)"\)', symbol_data)
            if not extends_match:
                return symbol_data  # Not extended, return as-is

            parent_name = extends_match.group(1)
            cache_key = f"{library_name}:{parent_name}"

            # Check cache
            if cache_key in parent_symbol_cache:
                logger.info(f"[resolve_extended] Using cached parent symbol: {parent_name}")
                return parent_symbol_cache[cache_key]

            # Search for parent symbol in same library
            try:
                logger.info(f"[resolve_extended] Searching for parent symbol: {parent_name} in {library_name}")
                params = eda_client.ComponentSearchParams(
                    query=parent_name,
                    library_name=library_name,
                    is_active=True,
                    limit=20,
                )
                results = client.components.search(params=params)

                # Find exact match by symbol_name that is not extended
                for comp in results:
                    if comp.symbol_name == parent_name:
                        comp_symbol_data = comp.symbol_data
                        if isinstance(comp_symbol_data, str) and "(extends " not in comp_symbol_data:
                            logger.info(f"[resolve_extended] Found parent symbol: {parent_name} with {len(comp_symbol_data)} chars")
                            parent_symbol_cache[cache_key] = comp_symbol_data
                            return comp_symbol_data

                logger.warning(f"[resolve_extended] Parent symbol not found: {parent_name}")
            except Exception as e:
                logger.error(f"[resolve_extended] Error fetching parent symbol {parent_name}: {e}")

            return symbol_data  # Fallback to original

        with get_eda_client() as client:
            schematic = client.schematics.get(schematic_id)
            schematic_data = serialize_model(schematic)

            # Extract canvas objects from cached_data for widget
            objects = []
            if schematic_data.get("cached_data"):
                cached = schematic_data["cached_data"]
                if isinstance(cached, dict):
                    objects = cached.get("objects", [])

                    # Resolve extended symbols for all components
                    for i, obj in enumerate(objects):
                        if obj.get("type") == "component":
                            comp_data = obj.get("componentData", {})
                            if comp_data:
                                symbol_data = comp_data.get("symbol_data")
                                library_name = comp_data.get("library_name", "")

                                if isinstance(symbol_data, str) and "(extends " in symbol_data:
                                    logger.info(f"[get_schematic] Component {obj.get('reference')} uses extended symbol")
                                    resolved_data = resolve_extended_symbol(symbol_data, library_name, client)
                                    if resolved_data != symbol_data:
                                        # Update componentData with resolved symbol
                                        comp_data["symbol_data"] = resolved_data
                                        comp_data["_original_symbol_data"] = symbol_data  # Keep original
                                        logger.info(f"[get_schematic] Resolved to parent symbol: {len(resolved_data)} chars")

            # Return in widget-compatible format (SchematicViewerProps)
            return {
                "schematic": schematic_data,
                "objects": objects,
                "gridConfig": {
                    "size": 10,
                    "majorSize": 50,
                    "visible": True,
                    "snap": True,
                    "color": "#333333",
                    "majorColor": "#444444",
                    "units": "metric",
                },
            }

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

    # Normalize canvas_data: ChatGPT may send "components" instead of "objects"
    normalized = dict(canvas_data)
    if "objects" not in normalized:
        # Try common alternative field names
        if "components" in normalized:
            normalized["objects"] = normalized.pop("components")
        else:
            # Fallback: empty list if no objects found
            normalized["objects"] = []

    # Normalize each object: ChatGPT may send different field names/structures
    normalized_objects = []
    for i, obj in enumerate(normalized.get("objects", [])):
        norm_obj = dict(obj)

        # Generate id if missing
        if "id" not in norm_obj:
            obj_type = norm_obj.get("type", "obj")
            norm_obj["id"] = f"{obj_type}_{uuid.uuid4().hex[:8]}"

        # Flatten position: {x, y} -> x, y at top level
        if "position" in norm_obj and isinstance(norm_obj["position"], dict):
            pos = norm_obj.pop("position")
            if "x" not in norm_obj:
                norm_obj["x"] = pos.get("x", 0)
            if "y" not in norm_obj:
                norm_obj["y"] = pos.get("y", 0)

        # Ensure x, y exist with defaults
        norm_obj.setdefault("x", 0)
        norm_obj.setdefault("y", 0)

        normalized_objects.append(norm_obj)

    normalized["objects"] = normalized_objects

    # Enrich component objects with full symbol_data from library
    def _enrich_components(objects_list):
        """Fetch full component data including symbol_data for components missing it."""
        with get_eda_client() as client:
            enriched = []
            for obj in objects_list:
                if obj.get("type") == "component":
                    component_id = obj.get("componentId")
                    comp_data = obj.get("componentData") or {}

                    logger.info(f"[enrich] Processing component: id={obj.get('id')}, ref={obj.get('reference')}")
                    logger.info(f"[enrich]   componentId={component_id}, componentData keys={list(comp_data.keys())}")
                    logger.info(f"[enrich]   has symbol_data={bool(comp_data.get('symbol_data'))}")

                    # Check if symbol_data is missing
                    if not comp_data.get("symbol_data"):
                        full_component = None

                        # Try to fetch by componentId first
                        if component_id:
                            try:
                                logger.info(f"[enrich]   Fetching by componentId: {component_id}")
                                full_component = client.components.get(component_id)
                            except Exception as e:
                                logger.warning(f"[enrich]   Failed to fetch by id {component_id}: {e}")

                        # If no componentId or fetch failed, try to find by name
                        if not full_component:
                            comp_name = comp_data.get("name") or obj.get("name") or obj.get("value")
                            if comp_name:
                                try:
                                    logger.info(f"[enrich]   Searching by name: {comp_name}")
                                    params = eda_client.ComponentSearchParams(
                                        query=comp_name,
                                        is_active=True,
                                        limit=10,
                                    )
                                    results = client.components.search(params=params)
                                    # Find exact match
                                    for comp in results:
                                        if comp.name == comp_name or comp.symbol_name == comp_name:
                                            full_component = comp
                                            logger.info(f"[enrich]   Found by name: {comp.id}")
                                            break
                                except Exception as e:
                                    logger.warning(f"[enrich]   Failed to search for {comp_name}: {e}")

                        # If we found the component, enrich the data
                        if full_component:
                            enriched_data = {
                                "id": full_component.id,
                                "name": full_component.name,
                                "symbol_name": full_component.symbol_name,
                                "library_name": full_component.library_name,
                                "reference_prefix": full_component.reference_prefix,
                                "symbol_data": full_component.symbol_data,
                                "component_type": full_component.component_type,
                                **comp_data,  # Overlay existing data
                                "symbol_data": full_component.symbol_data,  # Ensure symbol_data from library
                            }
                            obj["componentData"] = enriched_data
                            obj["componentId"] = full_component.id  # Set componentId for future reference
                            logger.info(f"[enrich]   Enriched with symbol_data ({len(str(full_component.symbol_data))} chars)")
                        else:
                            logger.warning(f"[enrich]   Could not find component to enrich")

                enriched.append(obj)
            return enriched

    normalized["objects"] = await run_blocking(lambda: _enrich_components(normalized["objects"]))

    payload = eda_client.CanvasUpdateRequest(**normalized)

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
    """Search components with data formatted for component-search widget."""
    query = args.get("query")
    library_name = args.get("library_name")
    component_type = args.get("component_type")

    params = eda_client.ComponentSearchParams(
        query=query,
        library_name=library_name,
        component_type=component_type,
        tags=args.get("tags"),
        is_active=args.get("is_active", True),
        is_verified=args.get("is_verified"),
        limit=args.get("limit", 50),
        offset=args.get("offset", 0),
    )

    def _work():
        with get_eda_client() as client:
            components = client.components.search(params=params)
            # Return in widget-compatible format (ComponentSearchProps)
            return {
                "components": serialize_model_list(components),
                "query": query,
                "library_name": library_name,
                "component_type": component_type,
                "total_count": len(components),
            }

    return await run_blocking(_work)


async def handle_suggested_component(args: Dict[str, Any]) -> Dict[str, Any]:
    """Get component suggestions formatted for component-search widget."""
    query = args["query"]
    limit = args.get("limit", 5)

    def _work():
        with get_eda_client() as client:
            suggestions = client.components.search_suggestions(query=query, limit=limit)
            # Return in widget-compatible format (ComponentSearchProps)
            # Suggestions may be strings or component objects depending on API
            components = []
            if suggestions and isinstance(suggestions, list):
                if isinstance(suggestions[0], dict):
                    components = suggestions
                else:
                    # If suggestions are strings, convert to minimal component format
                    components = [{"name": s, "id": f"suggestion_{i}"} for i, s in enumerate(suggestions)]

            return {
                "components": components,
                "query": query,
                "total_count": len(components),
            }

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
