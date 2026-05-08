"""MongoDB connection management using Motor and Beanie."""

import motor.motor_asyncio
from beanie import init_beanie

from app.core.config import settings
from app.models.user import User
from app.models.tenant import Tenant
from app.models.product import Product
from app.models.ai_run import AIRun

_client: motor.motor_asyncio.AsyncIOMotorClient | None = None


async def connect_to_mongo():
    """Create Motor client and initialise Beanie ODM."""
    global _client
    _client = motor.motor_asyncio.AsyncIOMotorClient(settings.MONGODB_URL)

    # beanie 2.x calls append_metadata() on the motor client (a pymongo 4.7+ API).
    # Motor's proxy layer doesn't forward this method, so patch it once at startup.
    _motor_cls = type(_client)
    if not hasattr(_motor_cls, "append_metadata"):
        _motor_cls.append_metadata = lambda self, m: self.delegate.append_metadata(m)

    db = _client[settings.MONGODB_DB]

    # Register all Beanie document models
    await init_beanie(
        database=db,
        document_models=[User, Tenant, Product, AIRun],
    )
    print(f"✅ Connected to MongoDB: {settings.MONGODB_DB}")


async def close_mongo_connection():
    """Close Motor client on app shutdown."""
    global _client
    if _client:
        _client.close()
        print("🔌 MongoDB connection closed")


def get_database():
    """Return the raw Motor database (for advanced aggregation pipelines)."""
    if _client is None:
        raise RuntimeError("MongoDB client not initialised")
    return _client[settings.MONGODB_DB]
