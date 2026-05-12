"""Shared helpers for converting query params into a Postgres date range.

A single function `resolve_range` covers three input shapes:
  1. ?year=2026&month=5    → 2026-05-01 to 2026-06-01
  2. ?year=2026            → 2026-01-01 to 2027-01-01
  3. ?start=...&end=...    → exact range (end is exclusive)
"""
from __future__ import annotations

from calendar import monthrange
from datetime import date, timedelta
from typing import Optional

from fastapi import HTTPException


def range_for(year: int, month: Optional[int] = None) -> tuple[date, date]:
    """Inclusive start, exclusive end. month=None → whole year."""
    if month is None:
        return date(year, 1, 1), date(year + 1, 1, 1)
    monthrange(year, month)
    start = date(year, month, 1)
    if month == 12:
        end = date(year + 1, 1, 1)
    else:
        end = date(year, month + 1, 1)
    return start, end


def resolve_range(
    year: Optional[int],
    month: Optional[int],
    start: Optional[date],
    end: Optional[date],
) -> tuple[date, date]:
    """Custom range wins; otherwise fall back to year/month."""
    if start and end:
        if end <= start:
            raise HTTPException(400, "end must be after start")
        return start, end
    if year is None:
        raise HTTPException(400, "either (year [+month]) or (start & end) is required")
    return range_for(year, month)


def prev_range(start: date, end: date) -> tuple[date, date]:
    """Previous period of equal length, for period-over-period deltas."""
    delta_days = (end - start).days
    return start - timedelta(days=delta_days), start


def cache_key(*parts) -> str:
    return ":".join(str(p) for p in parts)
