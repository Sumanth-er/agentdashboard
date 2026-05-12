# Agent Dashboard

A modern, responsive analytics dashboard for agent trace data stored in Postgres.

```
dashboard/
├── backend/                 FastAPI + asyncpg + SQL views/functions
│   ├── sql/
│   │   ├── 01_views.sql     all aggregation views (no indexes)
│   │   └── 02_functions.sql parameterised functions the API calls
│   ├── routes/              dashboard / agents / users endpoints
│   ├── setup_db.py          one-shot installer for tables + views + functions
│   ├── inject_sample_data.py  populates sample data
│   ├── db.py                async pool + TTL cache
│   └── main.py              FastAPI app
└── frontend/                React + Vite + Tailwind + Recharts
```

## Why views (not indexes)

You explicitly asked for views, not indexes. All aggregations are pre-shaped
through `CREATE OR REPLACE VIEW` so the API can ask for "summary per month"
in one call instead of joining tables on every request. Functions on top of
the views accept a date range — the same function powers "this month" and
"this year". Cache layer in `db.py` deduplicates repeat requests for 5 min.

If you later want to speed things up on very large datasets, the cleanest upgrade
is to convert the views in `01_views.sql` to `MATERIALIZED VIEW` and add a
nightly `REFRESH MATERIALIZED VIEW` job — no other code changes needed.

## Setup

### Prerequisites
- Postgres 13+ running
- Python 3.10+
- Node 18+

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

copy .env.example .env
# Edit .env to point DATABASE_URL at your Postgres instance.
# Example: postgresql://postgres:postgres@localhost:5432/agent_dashboard
# Make sure the database itself exists:  createdb agent_dashboard

# Installs tables (if missing), then all views and functions:
python setup_db.py

# Populate sample data (skip if your real tables are already populated):
python inject_sample_data.py

# Re-installing just views/functions later (after editing SQL):
python setup_db.py --views

# Start the API:
uvicorn main:app --reload --port 8000
```

API will be at http://localhost:8000 — OpenAPI docs at http://localhost:8000/docs

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 — Vite proxies `/api/*` to the FastAPI backend on :8000.

## Using your own Postgres

The dashboard works with **any Postgres instance** that has the four expected
tables. To deploy elsewhere:

1. Point `DATABASE_URL` in `backend/.env` at the target instance.
2. Run `python setup_db.py --views` to install only views + functions
   (skipping table creation if the tables already exist).
3. Done.

The views are idempotent (`CREATE OR REPLACE`), safe to re-run.

## Schema note

The original `observation_cost_tokens` definition had `input_cache_read` listed
twice. `setup_db.py` keeps a single column. If your real table has a different
column name (e.g. `input_cache_write`), edit `setup_db.py` and `sql/01_views.sql`
accordingly.

## What the dashboard shows

**Overview**
- 4 KPI cards: total cost, LLM/embedding split, total tokens, traces — each with sparkline + period-over-period delta
- Daily cost & token trend chart
- Token mix donut (input / output / cache / embedding / reasoning / audio)
- By-project, by-user, by-organization charts — each toggleable between cost and tokens
- Top users table and quick-stats panel (active users, agents, avg latency, $/1k tokens)

**Agents**
- All-agents bar chart + sortable table with calls, tokens, avg/p95 latency, cost
- Click any agent → drill-down view with daily activity and latency trend
- Cost/tokens toggle persists across views

**Users**
- Searchable user table with org and usage
- Click a user → per-agent breakdown for just that user

All three pages share the same Month/Year filter in the header — change it once,
the whole app re-fetches. Toggles (cost ↔ tokens) are pure client-state, no
extra requests.

## API surface

Each endpoint accepts **either** `year` (+ optional `month`) **or** an explicit
`start` + `end` range. End is exclusive.

```
GET /api/dashboard/summary    ?year=2026&month=5
GET /api/dashboard/summary    ?year=2026
GET /api/dashboard/summary    ?start=2026-05-01&end=2026-05-15

GET /api/dashboard/projects   [same params]
GET /api/dashboard/users      [same params]
GET /api/dashboard/orgs       [same params]
GET /api/dashboard/token-mix  [same params]

GET /api/agents/list          [same params]
GET /api/agents/detail        ?agent=researcher&...
GET /api/users/list           [same params]
GET /api/users/detail         ?user_id=u_001&...
```

## How dates flow to the views — sample format

The frontend sends `start` and `end` as **ISO date strings** (`YYYY-MM-DD`).
FastAPI parses them into Python `date` objects. asyncpg then binds them as
Postgres `date` values when calling the view-backed functions:

```
1. Browser   →  /api/dashboard/summary?start=2026-05-01&end=2026-06-01
2. FastAPI   →  start = date(2026, 5, 1), end = date(2026, 6, 1)
3. asyncpg   →  await conn.fetch(
                   "SELECT * FROM fn_summary($1, $2)",
                   date(2026, 5, 1), date(2026, 6, 1))
4. Postgres  →  SELECT * FROM fn_summary('2026-05-01'::date, '2026-06-01'::date);
```

You can call the functions directly in psql for testing:

```sql
-- Whole month of May 2026
SELECT * FROM fn_summary('2026-05-01', '2026-06-01');

-- A single day
SELECT * FROM fn_summary('2026-05-12', '2026-05-13');

-- One agent, last 30 days
SELECT * FROM fn_agent_detail('researcher', '2026-04-12', '2026-05-12');

-- All views queried the same way:
SELECT * FROM v_monthly_summary WHERE month >= '2026-01-01';
SELECT * FROM v_agent_daily     WHERE day BETWEEN '2026-05-01' AND '2026-05-31';
```

**Key rule:** the views/functions always use `[start, end)` — inclusive start,
exclusive end. That means "May 2026" is `('2026-05-01', '2026-06-01')`, not
`('2026-05-01', '2026-05-31')`. The frontend date picker reminds the user of
this with the "End date is exclusive" hint.

## Theming

- A Sun/Moon toggle in the header switches between dark and light modes.
- The preference is saved to `localStorage`, so it persists across reloads.
- First-visit default follows the OS `prefers-color-scheme`.
- Colors are driven by CSS variables in `src/index.css` (the `:root` block for
  light, `.dark` for dark) — Tailwind references them via `rgb(var(--bg) / <alpha>)`,
  so every Tailwind utility like `bg-bg-card` works in both themes automatically.
