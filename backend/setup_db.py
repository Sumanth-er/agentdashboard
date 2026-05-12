"""One-shot setup. Creates tables (if missing) and installs all views + functions.

Usage:
    python setup_db.py            # full setup (tables + views + functions)
    python setup_db.py --views    # only re-install views and functions
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import psycopg2
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/agent_dashboard")
SQL_DIR = Path(__file__).parent / "sql"

TABLE_DDL = """
CREATE TABLE IF NOT EXISTS observations (
    observation_id TEXT,
    trace_id TEXT,
    project_id TEXT,
    name TEXT,
    type TEXT,
    "timestamp" TIMESTAMPTZ,
    input TEXT,
    output TEXT,
    metadata JSONB,
    cost NUMERIC,
    latency NUMERIC,
    token JSONB
);

CREATE TABLE IF NOT EXISTS traces (
    trace_id TEXT,
    project_id TEXT,
    name TEXT,
    "timestamp" TIMESTAMPTZ,
    user_id TEXT,
    session_id TEXT,
    public BOOLEAN,
    input TEXT,
    output TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    observations TEXT[],
    scores JSONB,
    total_cost NUMERIC,
    latency NUMERIC,
    html_path TEXT
);

-- NOTE: the original schema had `input_cache_read` listed twice. Treating
-- the second occurrence as a typo and keeping a single column here.
CREATE TABLE IF NOT EXISTS observation_cost_tokens (
    trace_id TEXT,
    observation_id TEXT,
    input_tokens NUMERIC,
    output_tokens NUMERIC,
    total_tokens NUMERIC,
    input_cache_read NUMERIC,
    input_audio NUMERIC,
    output_audio NUMERIC,
    output_reasoning NUMERIC,
    input_cost NUMERIC,
    output_cost NUMERIC,
    total_cost NUMERIC,
    embedding_cost NUMERIC,
    embedding_token NUMERIC
);

CREATE TABLE IF NOT EXISTS user_org_info (
    user_id TEXT,
    user_name TEXT,
    organization TEXT,
    project_name TEXT
);
"""


def run_sql(cur, sql: str, label: str) -> None:
    print(f"  -> {label}")
    cur.execute(sql)


def main() -> None:
    only_views = "--views" in sys.argv

    print(f"Connecting to {DATABASE_URL.split('@')[-1]} ...")
    conn = psycopg2.connect(DATABASE_URL)
    conn.autocommit = True
    cur = conn.cursor()

    if not only_views:
        print("Creating tables (if missing)...")
        run_sql(cur, TABLE_DDL, "tables")

    print("Installing views...")
    run_sql(cur, (SQL_DIR / "01_views.sql").read_text(), "01_views.sql")

    print("Installing functions...")
    run_sql(cur, (SQL_DIR / "02_functions.sql").read_text(), "02_functions.sql")

    cur.close()
    conn.close()
    print("Setup complete.")


if __name__ == "__main__":
    main()
