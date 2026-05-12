-- ============================================================================
-- Dashboard Functions
-- Each function takes a date range and returns a result set ready for the API.
-- Safe to re-run.
-- ============================================================================

-- Summary KPIs for a date range.
CREATE OR REPLACE FUNCTION fn_summary(p_start DATE, p_end DATE)
RETURNS TABLE (
    total_cost       NUMERIC,
    llm_cost         NUMERIC,
    embedding_cost   NUMERIC,
    total_tokens     NUMERIC,
    trace_count      BIGINT,
    user_count       BIGINT,
    agent_count      BIGINT,
    avg_latency      NUMERIC
) AS $$
    SELECT
        COALESCE(SUM(total_cost), 0),
        COALESCE(SUM(llm_cost), 0),
        COALESCE(SUM(embedding_cost), 0),
        COALESCE(SUM(total_tokens), 0),
        COUNT(DISTINCT trace_id),
        COUNT(DISTINCT user_id),
        COUNT(DISTINCT agent_name),
        AVG(latency)
    FROM v_observation_enriched
    WHERE ts >= p_start AND ts < p_end;
$$ LANGUAGE sql STABLE;


-- Daily trend (for sparklines and main trend chart).
CREATE OR REPLACE FUNCTION fn_daily_trend(p_start DATE, p_end DATE)
RETURNS TABLE (
    day          DATE,
    total_cost   NUMERIC,
    total_tokens NUMERIC,
    trace_count  BIGINT
) AS $$
    SELECT day, total_cost, total_tokens, trace_count
    FROM v_daily_summary
    WHERE day >= p_start AND day < p_end
    ORDER BY day;
$$ LANGUAGE sql STABLE;


-- Per-project breakdown.
CREATE OR REPLACE FUNCTION fn_project_breakdown(p_start DATE, p_end DATE)
RETURNS TABLE (
    project_id   TEXT,
    project_name TEXT,
    total_cost   NUMERIC,
    total_tokens NUMERIC,
    trace_count  BIGINT
) AS $$
    SELECT
        v.project_id,
        COALESCE(MAX(u.project_name), v.project_id) AS project_name,
        SUM(v.total_cost),
        SUM(v.total_tokens),
        COUNT(DISTINCT v.trace_id)
    FROM v_observation_enriched v
    LEFT JOIN user_org_info u ON v.user_id = u.user_id AND v.project_id = u.project_name
    WHERE v.ts >= p_start AND v.ts < p_end
      AND v.project_id IS NOT NULL
    GROUP BY v.project_id
    ORDER BY SUM(v.total_cost) DESC NULLS LAST;
$$ LANGUAGE sql STABLE;


-- Per-user breakdown.
CREATE OR REPLACE FUNCTION fn_user_breakdown(p_start DATE, p_end DATE)
RETURNS TABLE (
    user_id      TEXT,
    user_name    TEXT,
    organization TEXT,
    total_cost   NUMERIC,
    total_tokens NUMERIC,
    trace_count  BIGINT
) AS $$
    SELECT
        user_id,
        MAX(user_name),
        MAX(organization),
        SUM(total_cost),
        SUM(total_tokens),
        COUNT(DISTINCT trace_id)
    FROM v_observation_enriched
    WHERE ts >= p_start AND ts < p_end
      AND user_id IS NOT NULL
    GROUP BY user_id
    ORDER BY SUM(total_cost) DESC NULLS LAST;
$$ LANGUAGE sql STABLE;


-- Per-organization breakdown.
CREATE OR REPLACE FUNCTION fn_org_breakdown(p_start DATE, p_end DATE)
RETURNS TABLE (
    organization TEXT,
    total_cost   NUMERIC,
    total_tokens NUMERIC,
    user_count   BIGINT,
    trace_count  BIGINT
) AS $$
    SELECT
        organization,
        SUM(total_cost),
        SUM(total_tokens),
        COUNT(DISTINCT user_id),
        COUNT(DISTINCT trace_id)
    FROM v_observation_enriched
    WHERE ts >= p_start AND ts < p_end
      AND organization IS NOT NULL
    GROUP BY organization
    ORDER BY SUM(total_cost) DESC NULLS LAST;
$$ LANGUAGE sql STABLE;


-- Token-mix donut data.
CREATE OR REPLACE FUNCTION fn_token_mix(p_start DATE, p_end DATE)
RETURNS TABLE (
    input_tokens     NUMERIC,
    output_tokens    NUMERIC,
    cache_tokens     NUMERIC,
    embedding_tokens NUMERIC,
    reasoning_tokens NUMERIC,
    audio_tokens     NUMERIC
) AS $$
    SELECT
        COALESCE(SUM(input_tokens), 0),
        COALESCE(SUM(output_tokens), 0),
        COALESCE(SUM(input_cache_read), 0),
        COALESCE(SUM(embedding_tokens), 0),
        COALESCE(SUM(output_reasoning), 0),
        COALESCE(SUM(input_audio + output_audio), 0)
    FROM v_observation_enriched
    WHERE ts >= p_start AND ts < p_end;
$$ LANGUAGE sql STABLE;


-- Agent list with usage stats. Use for the Agents page list.
CREATE OR REPLACE FUNCTION fn_agent_list(p_start DATE, p_end DATE)
RETURNS TABLE (
    agent_name   TEXT,
    total_cost   NUMERIC,
    total_tokens NUMERIC,
    call_count   BIGINT,
    avg_latency  NUMERIC,
    p95_latency  DOUBLE PRECISION
) AS $$
    SELECT
        agent_name,
        SUM(total_cost),
        SUM(total_tokens),
        COUNT(*),
        AVG(latency),
        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency)
    FROM v_observation_enriched
    WHERE ts >= p_start AND ts < p_end
      AND agent_name IS NOT NULL
    GROUP BY agent_name
    ORDER BY SUM(total_cost) DESC NULLS LAST;
$$ LANGUAGE sql STABLE;


-- Detail for one agent: daily time-series.
CREATE OR REPLACE FUNCTION fn_agent_detail(p_agent TEXT, p_start DATE, p_end DATE)
RETURNS TABLE (
    day          DATE,
    total_cost   NUMERIC,
    total_tokens NUMERIC,
    call_count   BIGINT,
    avg_latency  NUMERIC
) AS $$
    SELECT day, total_cost, total_tokens, call_count, avg_latency
    FROM v_agent_daily
    WHERE day >= p_start AND day < p_end
      AND agent_name = p_agent
    ORDER BY day;
$$ LANGUAGE sql STABLE;


-- Detail for one user: agent breakdown + daily trend.
CREATE OR REPLACE FUNCTION fn_user_detail(p_user TEXT, p_start DATE, p_end DATE)
RETURNS TABLE (
    agent_name   TEXT,
    total_cost   NUMERIC,
    total_tokens NUMERIC,
    call_count   BIGINT
) AS $$
    SELECT agent_name, SUM(total_cost), SUM(total_tokens), COUNT(*)
    FROM v_observation_enriched
    WHERE ts >= p_start AND ts < p_end
      AND user_id = p_user
      AND agent_name IS NOT NULL
    GROUP BY agent_name
    ORDER BY SUM(total_cost) DESC NULLS LAST;
$$ LANGUAGE sql STABLE;
