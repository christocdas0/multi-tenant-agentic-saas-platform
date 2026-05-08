"""PostgreSQL connection using SQLAlchemy async and asyncpg."""

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings

# ── Engine ────────────────────────────────────────────────────────────────────
engine = create_async_engine(
    settings.POSTGRES_URL,
    echo=settings.DEBUG,   # log SQL in development
    pool_size=10,
    max_overflow=20,
)

# Session factory
AsyncSessionFactory = async_sessionmaker(engine, expire_on_commit=False)


# ── Base class for SQLAlchemy models ──────────────────────────────────────────
class Base(DeclarativeBase):
    pass


# ── Dependency for routes ─────────────────────────────────────────────────────
async def get_db_session() -> AsyncSession:
    """
    FastAPI dependency that yields an AsyncSession per request.
    Session is committed and closed after the request completes.
    """
    async with AsyncSessionFactory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def create_db_tables():
    """Create all tables defined in SQLAlchemy models (dev only)."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✅ PostgreSQL tables created/verified")
