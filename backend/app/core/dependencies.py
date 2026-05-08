"""FastAPI dependency injection functions."""

from typing import Annotated, List

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError

from app.core.security import decode_token
from app.models.user import User, UserRole

security = HTTPBearer()


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(security)],
) -> User:
    """
    Validate JWT Bearer token and return the authenticated User document.
    Raises HTTP 401 if token is missing, invalid, or expired.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_token(credentials.credentials)
        if payload.get("type") != "access":
            raise credentials_exception
        user_id: str = payload.get("sub")
        if not user_id:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = await User.get(user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")

    return user


# Type alias for convenience in route signatures
CurrentUser = Annotated[User, Depends(get_current_user)]


def require_roles(*roles: UserRole):
    """
    RBAC dependency factory.

    Usage:
        @router.get("/admin-only")
        async def admin_endpoint(user = Depends(require_roles("platform_admin"))):
            ...
    """
    async def _check_role(current_user: CurrentUser) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Required roles: {list(roles)}. Your role: {current_user.role}",
            )
        return current_user
    return _check_role


async def get_tenant_id(
    x_tenant_id: Annotated[str | None, Header()] = None,
) -> str | None:
    """
    Extract and return the X-Tenant-ID header.
    Routes that require a tenant can add this as a dependency.
    """
    return x_tenant_id
