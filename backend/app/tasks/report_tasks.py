"""Celery background tasks."""

import asyncio
import logging

from app.tasks.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def generate_product_embedding(self, product_id: str):
    """
    Generate and store an embedding vector for a product.

    Implementation note: This uses OpenAI / sentence-transformers to encode
    the product name + description into a vector for similarity search
    (MongoDB Atlas Vector Search or pgvector in PostgreSQL).

    Steps:
    1. Fetch product from MongoDB (sync using pymongo)
    2. Concatenate name + description
    3. Call OpenAI embeddings API (or local sentence-transformers model)
    4. Save vector back to the product document
    """
    try:
        logger.info(f"Generating embedding for product {product_id}")

        # PATTERN (uncomment with real dependencies):
        # from pymongo import MongoClient
        # from openai import OpenAI
        # client = MongoClient(settings.MONGODB_URL)
        # db = client[settings.MONGODB_DB]
        # product = db.products.find_one({"_id": ObjectId(product_id)})
        # text = f"{product['name']} {product['description']}"
        # embedding = OpenAI().embeddings.create(input=text, model="text-embedding-3-small")
        # vector = embedding.data[0].embedding
        # db.products.update_one({"_id": ObjectId(product_id)}, {"$set": {"embedding": vector}})

        logger.info(f"Embedding generated for product {product_id} (stub)")
        return {"product_id": product_id, "status": "ok"}

    except Exception as exc:
        logger.error(f"Embedding task failed for {product_id}: {exc}")
        raise self.retry(exc=exc)


@celery_app.task
def generate_tenant_report(tenant_id: str, report_type: str = "monthly"):
    """
    Generate a PDF/Excel report for a tenant.
    Fired from an admin UI action or scheduled via Celery Beat.
    """
    logger.info(f"Generating {report_type} report for tenant {tenant_id}")
    # ... report generation logic
    return {"tenant_id": tenant_id, "report_type": report_type, "status": "generated"}
