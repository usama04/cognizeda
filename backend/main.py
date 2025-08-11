from fastapi import (
    FastAPI,
)
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.proxy_headers import ProxyHeadersMiddleware
from settings import settings
from api.api import api_router

app = FastAPI(
    docs_url="/docs" if settings.debug else None,
    redoc_url=None, 
    title="EasyEDA Clone Backend", 
    description="Backend API for EasyEDA Clone - Web-based EDA tool", 
    version="0.1.0",
    debug=settings.debug
)

# Respect X-Forwarded-* headers from reverse proxies (scheme/host)
app.add_middleware(ProxyHeadersMiddleware, trusted_hosts="*")

origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
)

# Include API router
app.include_router(api_router)

@app.get("/health")
async def health():
    return {"status": "ok"}

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        log_level=settings.log_level,
    )