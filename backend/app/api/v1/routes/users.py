"""User routes."""

import math

from fastapi import APIRouter, HTTPException, Query, status

from app.core.dependencies import CurrentUser
from app.core.security import hash_password
from app.models.tenant import Tenant
from app.models.user import User, UserRole
from app.schemas.auth import UserResponse
from app.schemas.user import (
    AdminUserCreateRequest,
    PaginatedUserResponse,
    UserAssignmentUpdateRequest,
    UserManagementResponse,
)

router = APIRouter(prefix="/users", tags=["Users"])

TENANT_ADMIN_ASSIGNABLE_ROLES = {UserRole.BUYER, UserRole.PLANNER, UserRole.VIEWER}


def _user_to_management_response(user: User) -> UserManagementResponse:
    return UserManagementResponse(
        id=str(user.id),
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        role=user.role.value,
        tenant_id=user.tenant_id,
        locale=user.locale.value,
        is_active=user.is_active,
        created_at=user.created_at,
    )


async def _validate_tenant_exists(tenant_id: str) -> None:
    tenant = await Tenant.get(tenant_id)
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant not found or inactive")


async def _resolve_creation_scope(current_user: User, body: AdminUserCreateRequest) -> tuple[UserRole, str | None]:
    if current_user.role == UserRole.PLATFORM_ADMIN:
        role = body.role
        tenant_id = body.tenant_id
    elif current_user.role == UserRole.TENANT_ADMIN:
        if body.role not in TENANT_ADMIN_ASSIGNABLE_ROLES:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant admins can only create buyer, planner, or viewer accounts")
        if not current_user.tenant_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant admin is missing tenant assignment")
        role = body.role
        tenant_id = current_user.tenant_id
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    if role == UserRole.PLATFORM_ADMIN:
        return role, None

    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant assignment is required for non-platform users")

    await _validate_tenant_exists(tenant_id)
    return role, tenant_id


async def _apply_assignment_update(
    current_user: User,
    target_user: User,
    body: UserAssignmentUpdateRequest,
) -> None:
    next_role = body.role or target_user.role
    next_tenant_id = body.tenant_id if body.tenant_id is not None else target_user.tenant_id

    if current_user.role == UserRole.TENANT_ADMIN:
        if target_user.tenant_id != current_user.tenant_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        if body.role and body.role not in TENANT_ADMIN_ASSIGNABLE_ROLES:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant admins can only assign buyer, planner, or viewer roles")
        next_role = body.role or target_user.role
        next_tenant_id = current_user.tenant_id
    elif current_user.role != UserRole.PLATFORM_ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    if next_role == UserRole.PLATFORM_ADMIN:
        next_tenant_id = None
    else:
        if not next_tenant_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant assignment is required for non-platform users")
        await _validate_tenant_exists(next_tenant_id)

    target_user.role = next_role
    target_user.tenant_id = next_tenant_id

    if body.locale is not None:
        target_user.locale = body.locale
    if body.is_active is not None:
        target_user.is_active = body.is_active


@router.get("/me", response_model=UserResponse, summary="Get current user profile")
async def get_me(current_user: CurrentUser):
    """Return the authenticated user's profile."""
    return UserResponse(
        id=str(current_user.id),
        email=current_user.email,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        role=current_user.role.value,
        tenant_id=current_user.tenant_id,
        locale=current_user.locale.value,
    )


@router.get("", response_model=PaginatedUserResponse, summary="List users")
async def list_users(
    current_user: CurrentUser,
    tenant_id: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    if current_user.role == UserRole.PLATFORM_ADMIN:
        query = User.find_all()
        if tenant_id:
            query = User.find(User.tenant_id == tenant_id)
    elif current_user.role == UserRole.TENANT_ADMIN:
        if not current_user.tenant_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant admin is missing tenant assignment")
        query = User.find(User.tenant_id == current_user.tenant_id)
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    total = await query.count()
    users = await query.skip((page - 1) * page_size).limit(page_size).to_list()

    return PaginatedUserResponse(
        items=[_user_to_management_response(user) for user in users],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=math.ceil(total / page_size) if total else 1,
    )


@router.post("", response_model=UserManagementResponse, status_code=status.HTTP_201_CREATED, summary="Create user")
async def create_user(current_user: CurrentUser, body: AdminUserCreateRequest):
    existing = await User.find_one(User.email == body.email)
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")

    role, tenant_id = await _resolve_creation_scope(current_user, body)

    user = User(
        email=body.email,
        hashed_password=hash_password(body.password),
        first_name=body.first_name,
        last_name=body.last_name,
        role=role,
        tenant_id=tenant_id,
        locale=body.locale,
    )
    await user.insert()

    return _user_to_management_response(user)


@router.patch("/{user_id}", response_model=UserManagementResponse, summary="Update user assignment")
async def update_user_assignment(user_id: str, body: UserAssignmentUpdateRequest, current_user: CurrentUser):
    target_user = await User.get(user_id)
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    await _apply_assignment_update(current_user, target_user, body)
    await target_user.save()
    return _user_to_management_response(target_user)
