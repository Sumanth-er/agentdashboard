"""Agents page: list + per-agent detail (time-series + latency stats)."""
from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import APIRouter, Query

from db import fetch_cached
from routes._helpers import cache_key, resolve_range

router = APIRouter()


@router.get("/list")
async def agent_list(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    rows = await fetch_cached(
        cache_key("agent_list", s, e),
        "SELECT * FROM fn_agent_list($1, $2)", s, e,
    )
    return {"rows": rows}


@router.get("/detail")
async def agent_detail(
    agent: str = Query(...),
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    rows = await fetch_cached(
        cache_key("agent_detail", agent, s, e),
        "SELECT * FROM fn_agent_detail($1, $2, $3)", agent, s, e,
    )
    return {"agent": agent, "rows": rows}
