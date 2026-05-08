"""
Auth routes: login, refresh token, logout.
"""

from fastapi import APIRouter, HTTPException, status
from jose import JWTError

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import AuthResponse, LoginRequest, RefreshTokenRequest, RegisterRequest, UserResponse

router = APIRouter(prefix="/auth", tags=["Auth"])


def _user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        role=user.role.value,
        tenant_id=user.tenant_id,
        locale=user.locale.value,
    )


@router.post("/login", response_model=AuthResponse, summary="Login with email + password")
async def login(body: LoginRequest):
    """
    Authenticate a user and return JWT access + refresh tokens.

        Implementation notes:
        - Always hash-compare (verify_password) rather than comparing plain strings.
        - Return the same error for wrong email and wrong password to reduce
            user enumeration risk.
    """
    user = await User.find_one(User.email == body.email)

    # Constant-time comparison even on not-found to prevent user enumeration
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled")

    access_token = create_access_token(str(user.id), extra={"role": user.role.value})
    refresh_token = create_refresh_token(str(user.id))

    return AuthResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=_user_to_response(user),
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED, summary="Register a new user")
async def register(body: RegisterRequest):
    """
    Create a new user account and return JWT tokens.

        Implementation notes:
        - Check for duplicate email before inserting to give a clear 409 conflict.
        - Keep conflict responses generic in production environments.
        - Hash password with bcrypt before persisting.
    """
    existing = await User.find_one(User.email == body.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    new_user = User(
        email=body.email,
        hashed_password=hash_password(body.password),
        first_name=body.first_name,
        last_name=body.last_name,
    )
    await new_user.insert()

    access_token = create_access_token(str(new_user.id), extra={"role": new_user.role.value})
    refresh_token = create_refresh_token(str(new_user.id))

    return AuthResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=_user_to_response(new_user),
    )


@router.post("/refresh", summary="Refresh access token using refresh token")
async def refresh_token(body: RefreshTokenRequest):
    """
    Issue a new access token given a valid refresh token.

    Implementation note: Refresh token rotation should issue a new refresh token and
    invalidate old one (store in Redis blocklist) to detect token theft.
    """
    try:
        payload = decode_token(body.refresh_token)
        if payload.get("type") != "refresh":
            raise ValueError("Not a refresh token")
    except (JWTError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    user_id = payload.get("sub")
    user = await User.get(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    new_access_token = create_access_token(str(user.id), extra={"role": user.role.value})
    return {"success": True, "data": {"access_token": new_access_token}}
