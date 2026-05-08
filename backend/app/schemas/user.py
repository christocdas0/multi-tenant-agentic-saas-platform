"""Pydantic schemas for user management endpoints."""

from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator

from app.models.user import UserRole


class UserManagementResponse(BaseModel):
    id: str
    email: str
    first_name: str
    last_name: str
    role: str
    tenant_id: str | None
    locale: str
    is_active: bool
    created_at: datetime


class PaginatedUserResponse(BaseModel):
    items: list[UserManagementResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class AdminUserCreateRequest(BaseModel):
    email: EmailStr
    password: str
    first_name: str
    last_name: str
    role: UserRole = UserRole.VIEWER
    tenant_id: str | None = None
    locale: str = "en"

    @field_validator("password")
    @classmethod
    def password_min_length(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters")
        return value


class UserAssignmentUpdateRequest(BaseModel):
    role: UserRole | None = None
    tenant_id: str | None = None
    locale: str | None = None
    is_active: bool | None = None