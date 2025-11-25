"""Middleware to add headers for Web Workers in sandboxed iframes.

This middleware ensures that JavaScript modules (.js, .mjs) served from the app
can be loaded as Web Workers in ChatGPT's sandboxed iframe environment.

Web Workers have strict CORS and security requirements:
- Must have correct MIME type (text/javascript or application/javascript)
- Must have proper CORS headers
- Cross-Origin-Embedder-Policy must allow cross-origin workers
"""

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response


class WorkerHeadersMiddleware(BaseHTTPMiddleware):
    """Adds necessary headers for Web Worker compatibility."""

    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)

        # Check if this is a JavaScript module that might be used as a worker
        path = request.url.path.lower()
        is_worker_file = (
            path.endswith('.worker.js') or
            path.endswith('.worker.mjs') or
            path.endswith('.worker.min.js') or
            path.endswith('.worker.min.mjs') or
            '/workers/' in path or
            '/worker/' in path
        )

        # For worker files, ensure proper MIME type and headers
        if is_worker_file:
            # Ensure correct MIME type for ES modules
            if path.endswith('.mjs') or path.endswith('.min.mjs'):
                response.headers['Content-Type'] = 'application/javascript; charset=utf-8'
            elif path.endswith('.js') or path.endswith('.min.js'):
                response.headers['Content-Type'] = 'application/javascript; charset=utf-8'

            # Add headers to allow cross-origin worker loading
            # These headers are critical for workers in sandboxed iframes
            response.headers['Cross-Origin-Embedder-Policy'] = 'credentialless'
            response.headers['Cross-Origin-Resource-Policy'] = 'cross-origin'

            # Ensure CORS headers are present (should already be set by CORSMiddleware)
            if 'Access-Control-Allow-Origin' not in response.headers:
                response.headers['Access-Control-Allow-Origin'] = '*'

        return response
