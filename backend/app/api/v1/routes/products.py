"""Product CRUD routes."""

import logging
import math
import socket
from typing import Annotated
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.config import settings
from app.core.dependencies import CurrentUser, get_tenant_id, require_roles
from app.models.product import Product
from app.models.tenant import Tenant, TenantPlan
from app.models.user import User, UserRole
from app.schemas.product import (
    PaginatedProductResponse,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
)
from app.tasks.report_tasks import generate_product_embedding

router = APIRouter(prefix="/products", tags=["Products"])

logger = logging.getLogger(__name__)

PRODUCT_WRITE_ROLES = (
    UserRole.PLATFORM_ADMIN,
    UserRole.TENANT_ADMIN,
    UserRole.BUYER,
    UserRole.PLANNER,
)


def _is_broker_reachable(broker_url: str, timeout: float = 0.2) -> bool:
    """Fast probe to avoid blocking the request when Redis/Celery is down."""
    parsed = urlparse(broker_url)
    host = parsed.hostname
    port = parsed.port or 6379

    if not host:
        return False

    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


async def _ensure_tenant(user: User) -> str:
    """Return the user's tenant_id, auto-creating a default tenant if needed."""
    if user.tenant_id:
        return user.tenant_id

    slug = f"default-{str(user.id)[:8]}"
    tenant = await Tenant.find_one(Tenant.slug == slug)
    if not tenant:
        tenant = Tenant(name=f"{user.first_name}'s Workspace", slug=slug, plan=TenantPlan.STARTER)
        await tenant.insert()

    user.tenant_id = str(tenant.id)
    await user.save()
    return user.tenant_id


def _product_to_response(p: Product) -> ProductResponse:
    return ProductResponse(
        id=str(p.id),
        tenant_id=p.tenant_id,
        sku=p.sku,
        name=p.name,
        description=p.description,
        category=p.category,
        price=p.price,
        currency=p.currency,
        image_url=p.image_url,
        tags=p.tags,
        metadata=p.metadata,
        created_at=p.created_at,
        updated_at=p.updated_at,
    )


@router.get("", response_model=PaginatedProductResponse, summary="List products (tenant-scoped)")
async def list_products(
    current_user: CurrentUser,
    tenant_id: Annotated[str | None, Depends(get_tenant_id)] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: str | None = Query(default=None),
):
    """
    Returns paginated products for the authenticated user's tenant.
    platform_admin can query any tenant by passing X-Tenant-ID header.
    """
    # Determine which tenant to query
    effective_tenant_id = (
        tenant_id if current_user.role == UserRole.PLATFORM_ADMIN else await _ensure_tenant(current_user)
    )

    query = Product.find(Product.tenant_id == effective_tenant_id, Product.is_active == True)  # noqa: E712
    if category:
        query = query.find(Product.category == category)

    total = await query.count()
    skip = (page - 1) * page_size
    products = await query.skip(skip).limit(page_size).to_list()

    return PaginatedProductResponse(
        items=[_product_to_response(p) for p in products],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=math.ceil(total / page_size) if total else 1,
    )


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def create_product(
    body: ProductCreate,
    current_user: Annotated[CurrentUser, Depends(require_roles(*PRODUCT_WRITE_ROLES))],
    tenant_id: Annotated[str | None, Depends(get_tenant_id)] = None,
):
    effective_tenant_id = (
        tenant_id if current_user.role == UserRole.PLATFORM_ADMIN else await _ensure_tenant(current_user)
    )

    # Check SKU uniqueness within tenant
    existing = await Product.find_one(
        Product.tenant_id == effective_tenant_id,
        Product.sku == body.sku,
    )
    if existing:
        raise HTTPException(status_code=409, detail=f"SKU '{body.sku}' already exists in this tenant")

    product = Product(tenant_id=effective_tenant_id, **body.model_dump())
    await product.insert()

    # Fire-and-forget Celery task — gracefully skip if worker/Redis is unavailable
    if _is_broker_reachable(settings.CELERY_BROKER_URL):
        try:
            generate_product_embedding.delay(str(product.id))
        except Exception:  # noqa: BLE001
            logger.warning("Celery unavailable – embedding generation skipped for product %s", product.id)
    else:
        logger.warning("Celery broker unreachable – embedding generation skipped for product %s", product.id)

    return _product_to_response(product)


@router.put("/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: str,
    body: ProductUpdate,
    current_user: Annotated[CurrentUser, Depends(require_roles(*PRODUCT_WRITE_ROLES))],
):
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    # Tenant isolation: non-platform-admins can only edit their own tenant's products
    if current_user.role != UserRole.PLATFORM_ADMIN and product.tenant_id != current_user.tenant_id:
        raise HTTPException(status_code=403, detail="Access denied")

    # Only update fields that were explicitly set
    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)

    await product.save()
    return _product_to_response(product)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: str,
    current_user: Annotated[CurrentUser, Depends(require_roles(UserRole.PLATFORM_ADMIN, UserRole.TENANT_ADMIN))],
):
    """Soft-delete: sets is_active=False rather than removing the document."""
    product = await Product.get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    product.is_active = False
    await product.save()
