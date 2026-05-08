"""User document model."""

from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from beanie import Document, Indexed
from pydantic import EmailStr, Field


class UserRole(str, Enum):
    PLATFORM_ADMIN = "platform_admin"
    TENANT_ADMIN = "tenant_admin"
    BUYER = "buyer"
    PLANNER = "planner"
    VIEWER = "viewer"


class UserLocale(str, Enum):
    EN = "en"
    AR = "ar"
    ZH = "zh"


class User(Document):
    """
    User document.
    Collection: users
    Indexes: email (unique), tenant_id
    """

    email: Indexed(EmailStr, unique=True)  # type: ignore[valid-type]
    hashed_password: str
    first_name: str
    last_name: str
    role: UserRole = UserRole.VIEWER
    tenant_id: Optional[str] = None   # None for platform_admin
    locale: UserLocale = UserLocale.EN
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "users"
        indexes = [
            "email",
            "tenant_id",
        ]

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"
