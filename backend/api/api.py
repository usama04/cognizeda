from fastapi import APIRouter
from api.projects import router as projects_router
from api.schematics import router as schematics_router
from api.pcbs import router as pcbs_router
from api.components import router as components_router
from api.footprints import router as footprints_router
from api.library_loader import router as library_loader_router
from api.symbols import router as symbols_router

api_router = APIRouter(prefix="/api/v1")

# Include all routers
api_router.include_router(projects_router)
api_router.include_router(schematics_router)
api_router.include_router(pcbs_router)
api_router.include_router(components_router)
api_router.include_router(footprints_router)
api_router.include_router(library_loader_router)
api_router.include_router(symbols_router)
