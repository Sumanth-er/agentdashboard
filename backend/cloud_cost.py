"""Cloud provider cost fetcher.

Pulls daily spend from Azure Cost Management or GCP Cloud Billing for the
given date range. Falls back to a deterministic mock when no credentials are
configured so the dashboard still renders during local development.

Provider selection via env:
    CLOUD_PROVIDER=azure  (requires AZURE_SUBSCRIPTION_ID / AZURE_TENANT_ID /
                           AZURE_CLIENT_ID / AZURE_CLIENT_SECRET)
    CLOUD_PROVIDER=gcp    (requires GCP_BILLING_ACCOUNT and a BigQuery export
                           configured at GCP_BQ_TABLE, plus
                           GOOGLE_APPLICATION_CREDENTIALS pointing to a key)
    CLOUD_PROVIDER=mock   (default — deterministic synthetic data)
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import os
import time
import urllib.parse
import urllib.request
from datetime import date, timedelta

CLOUD_PROVIDER = os.getenv("CLOUD_PROVIDER", "mock").lower()
CACHE_TTL = int(os.getenv("CLOUD_CACHE_TTL_SECONDS", "900"))

# Azure
AZURE_SUBSCRIPTION_ID = os.getenv("AZURE_SUBSCRIPTION_ID")
AZURE_TENANT_ID = os.getenv("AZURE_TENANT_ID")
AZURE_CLIENT_ID = os.getenv("AZURE_CLIENT_ID")
AZURE_CLIENT_SECRET = os.getenv("AZURE_CLIENT_SECRET")

# GCP
GCP_BILLING_ACCOUNT = os.getenv("GCP_BILLING_ACCOUNT")
GCP_BQ_TABLE = os.getenv("GCP_BQ_TABLE")  # e.g. project.dataset.gcp_billing_export_v1_XXX

_cache: dict[str, tuple[float, dict]] = {}
_cache_lock = asyncio.Lock()


async def get_cloud_cost(start: date, end: date) -> dict:
    """Returns {provider, total_cost, daily:[{day, cost}]} for [start, end)."""
    key = f"{CLOUD_PROVIDER}:{start.isoformat()}:{end.isoformat()}"
    now = time.time()
    async with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < CACHE_TTL:
            return hit[1]

    result: dict
    try:
        if CLOUD_PROVIDER == "azure" and AZURE_SUBSCRIPTION_ID and AZURE_TENANT_ID \
                and AZURE_CLIENT_ID and AZURE_CLIENT_SECRET:
            result = await asyncio.to_thread(_azure_cost, start, end)
        elif CLOUD_PROVIDER == "gcp" and GCP_BILLING_ACCOUNT and GCP_BQ_TABLE:
            result = await asyncio.to_thread(_gcp_cost, start, end)
        else:
            result = _mock_cost(start, end)
    except Exception as exc:  # never break the dashboard on a cloud-api hiccup
        result = _mock_cost(start, end)
        result["error"] = f"{type(exc).__name__}: {exc}"

    async with _cache_lock:
        _cache[key] = (time.time(), result)
    return result


def _mock_cost(start: date, end: date) -> dict:
    """Deterministic per-day cost so the UI shows stable values across reloads."""
    daily: list[dict] = []
    total = 0.0
    cur = start
    while cur < end:
        h = int(hashlib.md5(cur.isoformat().encode()).hexdigest()[:8], 16)
        cost = 35.0 + (h % 9000) / 100.0  # ~$35-$125/day
        daily.append({"day": cur.isoformat(), "cost": round(cost, 2)})
        total += cost
        cur += timedelta(days=1)
    return {"provider": "mock", "total_cost": round(total, 2), "daily": daily}


def _http_post_json(url: str, body: dict, headers: dict | None = None,
                    timeout: float = 30.0) -> dict:
    data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"Content-Type": "application/json",
                                          **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode())


def _http_post_form(url: str, form: dict, timeout: float = 30.0) -> dict:
    data = urllib.parse.urlencode(form).encode()
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"Content-Type": "application/x-www-form-urlencoded"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode())


def _azure_cost(start: date, end: date) -> dict:
    """Calls Azure Cost Management Query API for a daily breakdown."""
    token_url = f"https://login.microsoftonline.com/{AZURE_TENANT_ID}/oauth2/v2.0/token"
    token_resp = _http_post_form(token_url, {
        "grant_type": "client_credentials",
        "client_id": AZURE_CLIENT_ID,
        "client_secret": AZURE_CLIENT_SECRET,
        "scope": "https://management.azure.com/.default",
    })
    token = token_resp["access_token"]

    url = (f"https://management.azure.com/subscriptions/{AZURE_SUBSCRIPTION_ID}"
           "/providers/Microsoft.CostManagement/query?api-version=2023-11-01")
    # Azure end date is inclusive; subtract one day from exclusive end.
    az_end = end - timedelta(days=1)
    body = {
        "type": "ActualCost",
        "timeframe": "Custom",
        "timePeriod": {"from": start.isoformat(), "to": az_end.isoformat()},
        "dataset": {
            "granularity": "Daily",
            "aggregation": {"totalCost": {"name": "Cost", "function": "Sum"}},
        },
    }
    resp = _http_post_json(url, body, headers={"Authorization": f"Bearer {token}"})

    daily: list[dict] = []
    total = 0.0
    for row in resp.get("properties", {}).get("rows", []):
        cost = float(row[0])
        day_int = int(row[1])  # YYYYMMDD
        day = f"{day_int // 10000:04d}-{(day_int // 100) % 100:02d}-{day_int % 100:02d}"
        daily.append({"day": day, "cost": round(cost, 2)})
        total += cost
    daily.sort(key=lambda r: r["day"])
    return {"provider": "azure", "total_cost": round(total, 2), "daily": daily}


def _gcp_cost(start: date, end: date) -> dict:
    """Reads daily spend from the GCP Billing BigQuery export.

    Requires google-cloud-bigquery; if it's not installed we surface a clear
    error so the caller falls back to the mock provider.
    """
    try:
        from google.cloud import bigquery  # type: ignore
    except ImportError as exc:
        raise RuntimeError("google-cloud-bigquery not installed") from exc

    client = bigquery.Client()
    query = f"""
        SELECT DATE(usage_start_time) AS day,
               SUM(cost) AS cost
        FROM `{GCP_BQ_TABLE}`
        WHERE usage_start_time >= @start AND usage_start_time < @end
              AND billing_account_id = @billing_account
        GROUP BY day
        ORDER BY day
    """
    job_config = bigquery.QueryJobConfig(query_parameters=[
        bigquery.ScalarQueryParameter("start", "TIMESTAMP", start.isoformat()),
        bigquery.ScalarQueryParameter("end", "TIMESTAMP", end.isoformat()),
        bigquery.ScalarQueryParameter("billing_account", "STRING", GCP_BILLING_ACCOUNT),
    ])
    daily: list[dict] = []
    total = 0.0
    for row in client.query(query, job_config=job_config).result():
        cost = float(row["cost"] or 0)
        daily.append({"day": row["day"].isoformat(), "cost": round(cost, 2)})
        total += cost
    return {"provider": "gcp", "total_cost": round(total, 2), "daily": daily}
