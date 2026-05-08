"""FastAPI application entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.mongodb import connect_to_mongo, close_mongo_connection
from app.db.postgresql import create_db_tables
from app.middleware.tenant_middleware import TenantMiddleware


# ── Lifespan ──────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run startup tasks before yielding, shutdown tasks after."""
    # Startup
    await connect_to_mongo()
    await create_db_tables()
    yield
    # Shutdown
    await close_mongo_connection()


# ── App factory ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="Multi-Tenant Agentic SaaS Platform API",
    version="1.0.0",
    description="""
## Multi-Tenant Agentic SaaS Platform API

Provides REST endpoints for:
- **Auth** – JWT access + refresh tokens, RBAC
- **Products** – Multi-tenant product catalogue
- **Tenants** – Platform-admin tenant management
- **Users** – User profile & role management
- **AI** – LangGraph agentic AI runs
    """,
    docs_url="/docs",      # Swagger UI
    redoc_url="/redoc",    # ReDoc
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
# Restrict allowed origins per environment in production deployments.
# Credentials=True allows the browser to send cookies when needed.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Custom middleware ──────────────────────────────────────────────────────────
# Reads X-Tenant-ID header, validates it, attaches tenant to request.state
app.add_middleware(TenantMiddleware)

# ── Routes ────────────────────────────────────────────────────────────────────
app.include_router(api_router, prefix="/api/v1")


# ── Global exception handler ──────────────────────────────────────────────────
# Return a consistent error shape so the frontend can handle failures uniformly.
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": "Internal server error", "detail": str(exc)},
    )


@app.get("/health", tags=["Health"])
async def health_check():
    """Kubernetes liveness / readiness probe endpoint."""
    return {"status": "ok", "version": "1.0.0"}
