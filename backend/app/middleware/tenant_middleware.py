"""Tenant resolution middleware."""

import re

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

# Routes that don't require a tenant context
TENANT_EXEMPT_PATHS = re.compile(
    r"^/api/v1/(auth|tenants|health|docs|redoc|openapi\.json)"
)


class TenantMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request.state.tenant = None

        if TENANT_EXEMPT_PATHS.match(request.url.path):
            return await call_next(request)

        tenant_id = request.headers.get("X-Tenant-ID")
        if tenant_id:
            # Lazy import to avoid circular import at module load time
            from app.models.tenant import Tenant

            tenant = await Tenant.get(tenant_id)
            if tenant and tenant.is_active:
                request.state.tenant = tenant
            else:
                return JSONResponse(
                    status_code=400,
                    content={"success": False, "message": f"Invalid or inactive tenant: {tenant_id}"},
                )

        return await call_next(request)
