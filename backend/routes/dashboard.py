"""Main dashboard endpoints. Each returns enough data for a whole page section
so the frontend can toggle cost/tokens client-side without re-fetching."""
from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import APIRouter, Query

from cloud_cost import get_cloud_cost
from db import fetch_cached, fetch_one_cached
from routes._helpers import cache_key, prev_range, resolve_range

router = APIRouter()


def _pct(a, b):
    a = float(a or 0); b = float(b or 0)
    if b == 0:
        return None
    return round((a - b) / b * 100, 1)


@router.get("/summary")
async def summary(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    """KPI cards + daily trend + previous-period deltas."""
    s, e = resolve_range(year, month, start, end)
    ps, pe = prev_range(s, e)

    cur = await fetch_one_cached(
        cache_key("summary", s, e),
        "SELECT * FROM fn_summary($1, $2)", s, e,
    )
    prev = await fetch_one_cached(
        cache_key("summary", ps, pe),
        "SELECT * FROM fn_summary($1, $2)", ps, pe,
    )
    trend = await fetch_cached(
        cache_key("trend", s, e),
        "SELECT * FROM fn_daily_trend($1, $2)", s, e,
    )

    return {
        "range": {"start": str(s), "end": str(e)},
        "current": cur,
        "previous": prev,
        "delta_pct": {
            "total_cost":     _pct(cur.get("total_cost"),     prev.get("total_cost")),
            "llm_cost":       _pct(cur.get("llm_cost"),       prev.get("llm_cost")),
            "embedding_cost": _pct(cur.get("embedding_cost"), prev.get("embedding_cost")),
            "total_tokens":   _pct(cur.get("total_tokens"),   prev.get("total_tokens")),
            "trace_count":    _pct(cur.get("trace_count"),    prev.get("trace_count")),
            "user_count":     _pct(cur.get("user_count"),     prev.get("user_count")),
        },
        "trend": trend,
    }


@router.get("/cloud-cost")
async def cloud_cost(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    """Cloud-provider spend (Azure / GCP) for the same range as /summary."""
    s, e = resolve_range(year, month, start, end)
    ps, pe = prev_range(s, e)

    cur = await get_cloud_cost(s, e)
    prev = await get_cloud_cost(ps, pe)

    return {
        "provider": cur.get("provider", "mock"),
        "range": {"start": str(s), "end": str(e)},
        "current": {"total_cost": cur.get("total_cost", 0)},
        "previous": {"total_cost": prev.get("total_cost", 0)},
        "delta_pct": {"total_cost": _pct(cur.get("total_cost"), prev.get("total_cost"))},
        "trend": cur.get("daily", []),
        "error": cur.get("error"),
    }


@router.get("/projects")
async def projects(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    rows = await fetch_cached(
        cache_key("projects", s, e),
        "SELECT * FROM fn_project_breakdown($1, $2)", s, e,
    )
    return {"rows": rows}


@router.get("/users")
async def users_breakdown(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    rows = await fetch_cached(
        cache_key("dash_users", s, e),
        "SELECT * FROM fn_user_breakdown($1, $2)", s, e,
    )
    return {"rows": rows}


@router.get("/orgs")
async def orgs(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    rows = await fetch_cached(
        cache_key("orgs", s, e),
        "SELECT * FROM fn_org_breakdown($1, $2)", s, e,
    )
    return {"rows": rows}


@router.get("/token-mix")
async def token_mix(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    start: Optional[date] = Query(None),
    end: Optional[date] = Query(None),
):
    s, e = resolve_range(year, month, start, end)
    row = await fetch_one_cached(
        cache_key("tokenmix", s, e),
        "SELECT * FROM fn_token_mix($1, $2)", s, e,
    )
    return row
