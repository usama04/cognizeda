"""Typed HTTP client for the CognizEDA backend."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple, Type, TypeVar, Union

import httpx
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter
from typing_extensions import Literal

from mcpapp.settings import settings

JSONDict = Dict[str, Any]


class APIModel(BaseModel):
    """Base model with permissive config for backend payloads."""

    model_config = ConfigDict(extra="allow", populate_by_name=True)


class ProjectCreate(APIModel):
    name: str
    description: Optional[str] = None
    project_type: str = "project"
    project_metadata: Optional[JSONDict] = None


class ProjectUpdate(APIModel):
    name: Optional[str] = None
    description: Optional[str] = None
    project_metadata: Optional[JSONDict] = None
    status: Optional[str] = None


class Project(APIModel):
    id: str
    name: str
    description: Optional[str] = None
    project_type: str
    status: str
    version: int
    created_at: datetime
    updated_at: datetime
    project_metadata: Optional[JSONDict] = None
    s3_project_folder: Optional[str] = None


class RelatedSchematic(APIModel):
    id: str
    name: str
    sheet_number: int
    updated_at: datetime


class RelatedPCB(APIModel):
    id: str
    name: str
    width: Optional[float] = None
    height: Optional[float] = None
    updated_at: datetime


class ProjectWithRelations(Project):
    schematics: List[RelatedSchematic] = Field(default_factory=list)
    pcbs: List[RelatedPCB] = Field(default_factory=list)


class SchematicCreate(APIModel):
    name: str
    description: Optional[str] = None
    project_id: str
    sheet_number: int = 1
    parent_sheet_id: Optional[str] = None
    page_size: str = "A4"
    orientation: str = "landscape"


class SchematicUpdate(APIModel):
    name: Optional[str] = None
    description: Optional[str] = None
    sheet_number: Optional[int] = None
    page_size: Optional[str] = None
    orientation: Optional[str] = None
    cached_data: Optional[JSONDict] = None


class Schematic(APIModel):
    id: str
    name: str
    description: Optional[str] = None
    project_id: str
    s3_file_path: Optional[str] = None
    sheet_number: int
    parent_sheet_id: Optional[str] = None
    version: int
    page_size: str
    orientation: str
    created_at: datetime
    updated_at: datetime
    cached_data: Optional[JSONDict] = None


class Point(APIModel):
    x: float
    y: float


class ComponentData(APIModel):
    library_name: Optional[str] = None
    symbol_name: Optional[str] = None
    symbol_data: Optional[str] = None
    pins: Optional[List[JSONDict]] = None


class BaseCanvasObject(APIModel):
    id: str
    type: str
    x: float
    y: float
    width: Optional[float] = 0
    height: Optional[float] = 0
    rotation: Optional[float] = 0


class ComponentObject(BaseCanvasObject):
    type: Literal["component"]
    componentId: Optional[str] = None
    reference: Optional[str] = None
    value: Optional[str] = None
    mirror: Optional[str] = "not_mirrored"
    componentData: Optional[ComponentData] = None


class WireObject(BaseCanvasObject):
    type: Literal["wire"]
    points: List[Point]
    color: Optional[str] = None
    width: Optional[float] = None


class NetLabelObject(BaseCanvasObject):
    type: Literal["net_label"]
    text: str


CanvasObject = Union[ComponentObject, WireObject, NetLabelObject, BaseCanvasObject]


class CanvasUpdateRequest(APIModel):
    objects: List[CanvasObject]


class SchematicDownloadInfo(APIModel):
    download_url: str
    filename: str


class ComponentCreate(APIModel):
    name: str
    description: Optional[str] = None
    symbol_name: str
    reference_prefix: str
    library_name: str
    symbol_data: str
    properties: Optional[JSONDict] = None
    datasheet_url: Optional[str] = None
    manufacturer: Optional[str] = None
    manufacturer_part_number: Optional[str] = None
    tags: Optional[List[str]] = None
    component_type: str = "generic"


class ComponentUpdate(APIModel):
    name: Optional[str] = None
    description: Optional[str] = None
    symbol_data: Optional[str] = None
    properties: Optional[JSONDict] = None
    datasheet_url: Optional[str] = None
    manufacturer: Optional[str] = None
    manufacturer_part_number: Optional[str] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None


class Component(APIModel):
    id: str
    name: str
    description: Optional[str] = None
    symbol_name: str
    reference_prefix: str
    library_name: str
    symbol_data: str
    properties: Optional[JSONDict] = None
    datasheet_url: Optional[str] = None
    manufacturer: Optional[str] = None
    manufacturer_part_number: Optional[str] = None
    tags: Optional[List[str]] = None
    component_type: str
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime


class ComponentSearchParams(APIModel):
    query: Optional[str] = None
    library_name: Optional[str] = None
    component_type: Optional[str] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = True
    is_verified: Optional[bool] = None
    limit: int = 100
    offset: int = 0


class FootprintCreate(APIModel):
    name: str
    description: Optional[str] = None
    footprint_name: str
    library_name: str
    footprint_data: JSONDict
    model_3d_path: Optional[str] = None
    properties: Optional[JSONDict] = None
    width: Optional[float] = None
    height: Optional[float] = None
    pad_count: Optional[int] = None
    tags: Optional[List[str]] = None
    footprint_type: str = "smd"
    package_type: Optional[str] = None


class FootprintUpdate(APIModel):
    name: Optional[str] = None
    description: Optional[str] = None
    properties: Optional[JSONDict] = None
    model_3d_path: Optional[str] = None
    tags: Optional[List[str]] = None
    package_type: Optional[str] = None
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None


class Footprint(APIModel):
    id: str
    name: str
    description: Optional[str] = None
    footprint_name: str
    library_name: str
    footprint_data: JSONDict
    model_3d_path: Optional[str] = None
    properties: Optional[JSONDict] = None
    width: Optional[float] = None
    height: Optional[float] = None
    pad_count: Optional[int] = None
    tags: Optional[List[str]] = None
    footprint_type: str
    package_type: Optional[str] = None
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime


class FootprintSearchParams(APIModel):
    search: Optional[str] = None
    library_name: Optional[str] = None
    footprint_type: Optional[str] = None
    package_type: Optional[str] = None
    pad_count_min: Optional[int] = None
    pad_count_max: Optional[int] = None
    tags: Optional[List[str]] = None
    is_active: Optional[bool] = True
    is_verified: Optional[bool] = None
    limit: int = 100
    offset: int = 0


class SymbolGenerateRequest(APIModel):
    canvas_data: JSONDict
    symbol_name: str
    reference: str = "U"
    value: str = ""


class SymbolGenerationResult(APIModel):
    success: bool
    symbol_content: str
    symbol_name: str
    message: str


class SymbolParseResponse(APIModel):
    success: bool
    kicad_format: JSONDict
    symbol_content: Optional[str] = None
    message: Optional[str] = None


class KicadToCanvasRequest(APIModel):
    symbol_content: str


class SymbolCanvasResponse(APIModel):
    success: bool
    kicad_format: JSONDict
    message: Optional[str] = None


class SaveSymbolRequest(APIModel):
    component_id: str
    project_id: str
    symbol_content: str
    symbol_name: str


class SaveSymbolResponse(APIModel):
    success: bool
    s3_key: str
    symbol_id: str
    message: str


class BulkUpdateResult(APIModel):
    updated_count: int


@dataclass
class DownloadedFile:
    filename: str
    content_type: str
    content: bytes


class EDAClientError(RuntimeError):
    """Raised when the backend returns an error or the request fails."""

    def __init__(self, message: str, status_code: Optional[int] = None):
        super().__init__(message)
        self.status_code = status_code


_ModelT = TypeVar("_ModelT", bound=APIModel)


class EDAClient:
    """High-level HTTP client for the CognizEDA backend."""

    def __init__(
        self,
        *,
        base_url: Optional[str] = None,
        timeout: Optional[float] = None,
        client: Optional[httpx.Client] = None,
    ) -> None:
        backend_settings = settings.backend
        api_base = base_url or backend_settings.api_base_url
        self._client = client or httpx.Client(
            base_url=api_base,
            timeout=timeout or backend_settings.timeout,
            headers={"Accept": "application/json"},
            proxies=settings.proxy.proxies,
        )
        self._owns_client = client is None

        self.projects = _ProjectsAPI(self)
        self.schematics = _SchematicsAPI(self)
        self.components = _ComponentsAPI(self)
        self.footprints = _FootprintsAPI(self)
        self.symbols = _SymbolsAPI(self)

    def close(self) -> None:
        if self._owns_client:
            self._client.close()

    def __enter__(self) -> "EDAClient":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()

    def _prepare_body(self, payload: Any) -> Any:
        if payload is None:
            return None
        if isinstance(payload, BaseModel):
            return payload.model_dump(exclude_none=True)
        if isinstance(payload, list):
            return [self._prepare_body(item) for item in payload]
        if isinstance(payload, dict):
            return {k: self._prepare_body(v) for k, v in payload.items()}
        return payload

    def _coerce_param_value(self, value: Any) -> Any:
        if isinstance(value, bool):
            return str(value).lower()
        return value

    def _prepare_params(self, params: Optional[Mapping[str, Any]]) -> Optional[List[Tuple[str, Any]]]:
        if not params:
            return None
        normalized: List[Tuple[str, Any]] = []
        for key, value in params.items():
            if value is None:
                continue
            if isinstance(value, (list, tuple, set)):
                for item in value:
                    if item is None:
                        continue
                    normalized.append((key, self._coerce_param_value(item)))
            else:
                normalized.append((key, self._coerce_param_value(value)))
        return normalized or None

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: Optional[Mapping[str, Any]] = None,
        json: Any = None,
        expect_json: bool = True,
    ) -> Any:
        try:
            response = self._client.request(
                method,
                path,
                params=self._prepare_params(params),
                json=self._prepare_body(json),
            )
            response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            detail: Any
            try:
                detail = exc.response.json()
            except ValueError:
                detail = exc.response.text
            message = f"{exc.response.status_code} {exc.request.method} {exc.request.url.path}: {detail}"
            raise EDAClientError(message, status_code=exc.response.status_code) from exc
        except httpx.RequestError as exc:
            raise EDAClientError(str(exc)) from exc

        if not expect_json:
            return response

        if response.status_code == 204 or not response.content:
            return None

        content_type = response.headers.get("Content-Type", "").lower()
        if "application/json" in content_type:
            return response.json()
        return response.content

    @staticmethod
    def _parse_model(model: Type[_ModelT], payload: Any) -> _ModelT:
        return model.model_validate(payload)

    @staticmethod
    def _parse_model_list(model: Type[_ModelT], payload: Any) -> List[_ModelT]:
        adapter = TypeAdapter(list[model])  # type: ignore[arg-type]
        return adapter.validate_python(payload)

    @staticmethod
    def _parse_str_list(payload: Any) -> List[str]:
        return TypeAdapter(list[str]).validate_python(payload)

    @staticmethod
    def _to_downloaded_file(response: httpx.Response) -> DownloadedFile:
        disposition = response.headers.get("Content-Disposition", "")
        filename = "download"
        for part in disposition.split(';'):
            part = part.strip()
            if part.lower().startswith("filename="):
                filename = part.split("=", 1)[1].strip('"')
                break
        return DownloadedFile(
            filename=filename,
            content_type=response.headers.get("Content-Type", "application/octet-stream"),
            content=response.content,
        )


class _EndpointGroup:
    def __init__(self, client: EDAClient) -> None:
        self._client = client


class _ProjectsAPI(_EndpointGroup):
    def create(self, payload: ProjectCreate) -> Project:
        data = self._client._request("POST", "/projects/", json=payload)
        return self._client._parse_model(Project, data)

    def list(
        self,
        *,
        status: Optional[str] = "active",
        limit: int = 100,
        offset: int = 0,
    ) -> List[Project]:
        data = self._client._request(
            "GET",
            "/projects/",
            params={
                "status": status,
                "limit": limit,
                "offset": offset,
            },
        )
        return self._client._parse_model_list(Project, data)

    def get(self, project_id: str) -> Project:
        data = self._client._request("GET", f"/projects/{project_id}")
        return self._client._parse_model(Project, data)

    def get_full(self, project_id: str) -> ProjectWithRelations:
        data = self._client._request("GET", f"/projects/{project_id}/full")
        return self._client._parse_model(ProjectWithRelations, data)

    def update(self, project_id: str, payload: ProjectUpdate) -> Project:
        data = self._client._request("PUT", f"/projects/{project_id}", json=payload)
        return self._client._parse_model(Project, data)

    def delete(self, project_id: str) -> None:
        self._client._request("DELETE", f"/projects/{project_id}")


class _SchematicsAPI(_EndpointGroup):
    def create(self, payload: SchematicCreate) -> Schematic:
        data = self._client._request("POST", "/schematics/", json=payload)
        return self._client._parse_model(Schematic, data)

    def list_for_project(self, project_id: str) -> List[Schematic]:
        data = self._client._request("GET", f"/schematics/project/{project_id}")
        return self._client._parse_model_list(Schematic, data)

    def get(self, schematic_id: str) -> Schematic:
        data = self._client._request("GET", f"/schematics/{schematic_id}")
        return self._client._parse_model(Schematic, data)

    def download(self, schematic_id: str) -> SchematicDownloadInfo:
        data = self._client._request("GET", f"/schematics/{schematic_id}/download")
        return self._client._parse_model(SchematicDownloadInfo, data)

    def hierarchy(self, schematic_id: str) -> Any:
        return self._client._request("GET", f"/schematics/{schematic_id}/hierarchy")

    def update(self, schematic_id: str, payload: SchematicUpdate) -> Schematic:
        data = self._client._request("PUT", f"/schematics/{schematic_id}", json=payload)
        return self._client._parse_model(Schematic, data)

    def delete(self, schematic_id: str) -> None:
        self._client._request("DELETE", f"/schematics/{schematic_id}")

    def update_from_canvas(self, schematic_id: str, payload: CanvasUpdateRequest) -> Schematic:
        data = self._client._request("PUT", f"/schematics/{schematic_id}/canvas", json=payload)
        return self._client._parse_model(Schematic, data)


class _ComponentsAPI(_EndpointGroup):
    def create(self, payload: ComponentCreate) -> Component:
        data = self._client._request("POST", "/components/", json=payload)
        return self._client._parse_model(Component, data)

    def search(
        self,
        params: Optional[ComponentSearchParams] = None,
        *,
        query: Optional[str] = None,
        library_name: Optional[str] = None,
        component_type: Optional[str] = None,
        tags: Optional[Sequence[str]] = None,
        is_active: Optional[bool] = True,
        is_verified: Optional[bool] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Component]:
        params_model = params or ComponentSearchParams(
            query=query,
            library_name=library_name,
            component_type=component_type,
            tags=list(tags) if tags is not None else None,
            is_active=is_active,
            is_verified=is_verified,
            limit=limit,
            offset=offset,
        )
        data = self._client._request("GET", "/components/search", params=params_model.model_dump())
        return self._client._parse_model_list(Component, data)

    def list_libraries(self) -> List[str]:
        data = self._client._request("GET", "/components/libraries")
        return self._client._parse_str_list(data)

    def list_by_library(
        self,
        library_name: str,
        *,
        is_active: Optional[bool] = True,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Component]:
        data = self._client._request(
            "GET",
            f"/components/library/{library_name}",
            params={"is_active": is_active, "limit": limit, "offset": offset},
        )
        return self._client._parse_model_list(Component, data)

    def get(self, component_id: str) -> Component:
        data = self._client._request("GET", f"/components/{component_id}")
        return self._client._parse_model(Component, data)

    def update(self, component_id: str, payload: ComponentUpdate) -> Component:
        data = self._client._request("PUT", f"/components/{component_id}", json=payload)
        return self._client._parse_model(Component, data)

    def delete(self, component_id: str) -> None:
        self._client._request("DELETE", f"/components/{component_id}")

    def bulk_create(self, payloads: Sequence[ComponentCreate]) -> List[Component]:
        data = self._client._request("POST", "/components/bulk", json=list(payloads))
        return self._client._parse_model_list(Component, data)

    def bulk_update(self, component_ids: Sequence[str], update: ComponentUpdate) -> BulkUpdateResult:
        data = self._client._request(
            "POST",
            "/components/bulk-update",
            json={"component_ids": list(component_ids), "update_data": update},
        )
        return self._client._parse_model(BulkUpdateResult, data)

    def search_suggestions(self, query: str, *, limit: int = 10) -> List[str]:
        data = self._client._request(
            "GET",
            "/components/search/suggestions",
            params={"query": query, "limit": limit},
        )
        return self._client._parse_str_list(data)

    def search_filters(self) -> JSONDict:
        return self._client._request("GET", "/components/filters")

    def download(self, component_id: str) -> DownloadedFile:
        response = self._client._request(
            "GET",
            f"/components/{component_id}/download",
            expect_json=False,
        )
        return self._client._to_downloaded_file(response)


class _FootprintsAPI(_EndpointGroup):
    def create(self, payload: FootprintCreate) -> Footprint:
        data = self._client._request("POST", "/footprints/", json=payload)
        return self._client._parse_model(Footprint, data)

    def search(
        self,
        params: Optional[FootprintSearchParams] = None,
        *,
        search: Optional[str] = None,
        library_name: Optional[str] = None,
        footprint_type: Optional[str] = None,
        package_type: Optional[str] = None,
        pad_count_min: Optional[int] = None,
        pad_count_max: Optional[int] = None,
        tags: Optional[Sequence[str]] = None,
        is_active: Optional[bool] = True,
        is_verified: Optional[bool] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Footprint]:
        params_model = params or FootprintSearchParams(
            search=search,
            library_name=library_name,
            footprint_type=footprint_type,
            package_type=package_type,
            pad_count_min=pad_count_min,
            pad_count_max=pad_count_max,
            tags=list(tags) if tags is not None else None,
            is_active=is_active,
            is_verified=is_verified,
            limit=limit,
            offset=offset,
        )
        data = self._client._request("GET", "/footprints/search", params=params_model.model_dump())
        return self._client._parse_model_list(Footprint, data)

    def list_libraries(self) -> List[str]:
        data = self._client._request("GET", "/footprints/libraries")
        return self._client._parse_str_list(data)

    def list_by_library(
        self,
        library_name: str,
        *,
        is_active: Optional[bool] = True,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Footprint]:
        data = self._client._request(
            "GET",
            f"/footprints/library/{library_name}",
            params={"is_active": is_active, "limit": limit, "offset": offset},
        )
        return self._client._parse_model_list(Footprint, data)

    def list_by_pad_count(
        self,
        pad_count: int,
        *,
        is_active: Optional[bool] = True,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Footprint]:
        data = self._client._request(
            "GET",
            f"/footprints/by-pad-count/{pad_count}",
            params={"is_active": is_active, "limit": limit, "offset": offset},
        )
        return self._client._parse_model_list(Footprint, data)

    def get(self, footprint_id: str) -> Footprint:
        data = self._client._request("GET", f"/footprints/{footprint_id}")
        return self._client._parse_model(Footprint, data)

    def update(self, footprint_id: str, payload: FootprintUpdate) -> Footprint:
        data = self._client._request("PUT", f"/footprints/{footprint_id}", json=payload)
        return self._client._parse_model(Footprint, data)

    def delete(self, footprint_id: str) -> None:
        self._client._request("DELETE", f"/footprints/{footprint_id}")

    def bulk_create(self, payloads: Sequence[FootprintCreate]) -> List[Footprint]:
        data = self._client._request("POST", "/footprints/bulk", json=list(payloads))
        return self._client._parse_model_list(Footprint, data)

    def bulk_update(self, footprint_ids: Sequence[str], update: FootprintUpdate) -> BulkUpdateResult:
        data = self._client._request(
            "POST",
            "/footprints/bulk-update",
            json={"footprint_ids": list(footprint_ids), "update_data": update},
        )
        return self._client._parse_model(BulkUpdateResult, data)


class _SymbolsAPI(_EndpointGroup):
    def generate(self, payload: SymbolGenerateRequest) -> SymbolGenerationResult:
        data = self._client._request("POST", "/symbols/generate-kicad-symbol", json=payload)
        return self._client._parse_model(SymbolGenerationResult, data)

    def parse_canvas(self, canvas_data: JSONDict) -> SymbolParseResponse:
        data = self._client._request("POST", "/symbols/parse-canvas-to-kicad", json=canvas_data)
        return self._client._parse_model(SymbolParseResponse, data)

    def kicad_to_canvas(self, payload: KicadToCanvasRequest) -> SymbolCanvasResponse:
        data = self._client._request("POST", "/symbols/kicad-to-canvas", json=payload)
        return self._client._parse_model(SymbolCanvasResponse, data)

    def save(self, payload: SaveSymbolRequest) -> SaveSymbolResponse:
        data = self._client._request("POST", "/symbols/save-to-s3", json=payload)
        return self._client._parse_model(SaveSymbolResponse, data)
