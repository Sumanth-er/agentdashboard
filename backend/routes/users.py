"""Users page: list of users with org + usage, and per-user agent breakdown."""
from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import APIRouter, Query

from db import fetch_cached
from routes._helpers import cache_key, resolve_range

router = APIRouter()


@router.get("/list")
async def user_list(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    rows = await fetch_cached(
        cache_key("user_list", s, e),
        "SELECT * FROM fn_user_breakdown($1, $2)", s, e,
    )
    return {"rows": rows}


@router.get("/detail")
async def user_detail(
    user_id: str = Query(...),
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    rows = await fetch_cached(
        cache_key("user_detail", user_id, s, e),
        "SELECT * FROM fn_user_detail($1, $2, $3)", user_id, s, e,
    )
    return {"user_id": user_id, "rows": rows}
