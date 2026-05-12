"""Async Postgres pool + lightweight TTL cache for repeated dashboard queries."""
from __future__ import annotations

import asyncio
import os
import time
from typing import Any

import asyncpg
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/agent_dashboard")
CACHE_TTL = int(os.getenv("CACHE_TTL_SECONDS", "300"))

_pool: asyncpg.Pool | None = None
_cache: dict[str, tuple[float, Any]] = {}
_cache_lock = asyncio.Lock()


async def get_pool() -> asyncpg.Pool:
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=10)
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


def _records_to_dicts(records: list[asyncpg.Record]) -> list[dict]:
    return [dict(r) for r in records]


async def fetch_cached(key: str, sql: str, *args) -> list[dict]:
    """Run a query through the in-memory TTL cache. Returns list[dict]."""
    now = time.time()
    async with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < CACHE_TTL:
            return hit[1]

    pool = await get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(sql, *args)
    result = _records_to_dicts(rows)

    async with _cache_lock:
        _cache[key] = (now, result)
    return result


async def fetch_one_cached(key: str, sql: str, *args) -> dict:
    rows = await fetch_cached(key, sql, *args)
    return rows[0] if rows else {}


def clear_cache() -> None:
    _cache.clear()
