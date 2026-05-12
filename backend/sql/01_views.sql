-- ============================================================================
-- Dashboard Views
-- Run via setup_db.py. Safe to re-run (uses CREATE OR REPLACE).
-- ============================================================================

-- Base join: observations + cost/token + trace user_id + org info.
-- Everything else builds on this view, so we centralise the join logic.
CREATE OR REPLACE VIEW v_observation_enriched AS
SELECT
    o.observation_id,
    o.trace_id,
    o.project_id,
    o.name              AS agent_name,
    o.type              AS observation_type,
    o."timestamp"       AS ts,
    o.latency,
    t.user_id,
    COALESCE(oct.input_tokens, 0)      AS input_tokens,
    COALESCE(oct.output_tokens, 0)     AS output_tokens,
    COALESCE(oct.total_tokens, 0)      AS total_tokens,
    COALESCE(oct.input_cache_read, 0)  AS input_cache_read,
    COALESCE(oct.input_audio, 0)       AS input_audio,
    COALESCE(oct.output_audio, 0)      AS output_audio,
    COALESCE(oct.output_reasoning, 0)  AS output_reasoning,
    COALESCE(oct.input_cost, 0)        AS input_cost,
    COALESCE(oct.output_cost, 0)       AS output_cost,
    COALESCE(oct.total_cost, 0)        AS llm_cost,
    COALESCE(oct.embedding_cost, 0)    AS embedding_cost,
    COALESCE(oct.embedding_token, 0)   AS embedding_tokens,
    COALESCE(oct.total_cost, 0) + COALESCE(oct.embedding_cost, 0) AS total_cost,
    uoi.user_name,
    uoi.organization,
    uoi.project_name
FROM observations o
LEFT JOIN observation_cost_tokens oct ON o.observation_id = oct.observation_id
LEFT JOIN traces t                    ON o.trace_id = t.trace_id
LEFT JOIN user_org_info uoi           ON t.user_id = uoi.user_id;


-- Monthly rollup — powers the main page KPI cards.
CREATE OR REPLACE VIEW v_monthly_summary AS
SELECT
    date_trunc('month', ts)::date AS month,
    SUM(llm_cost)         AS llm_cost,
    SUM(embedding_cost)   AS embedding_cost,
    SUM(total_cost)       AS total_cost,
    SUM(input_tokens)     AS input_tokens,
    SUM(output_tokens)    AS output_tokens,
    SUM(embedding_tokens) AS embedding_tokens,
    SUM(total_tokens + embedding_tokens) AS total_tokens,
    SUM(input_cache_read) AS cache_tokens,
    SUM(output_reasoning) AS reasoning_tokens,
    SUM(input_audio + output_audio) AS audio_tokens,
    COUNT(DISTINCT agent_name) AS agent_count,
    COUNT(DISTINCT trace_id)   AS trace_count,
    COUNT(DISTINCT user_id)    AS user_count,
    AVG(latency)               AS avg_latency
FROM v_observation_enriched
GROUP BY 1;


-- Daily rollup — powers trend lines and sparklines.
CREATE OR REPLACE VIEW v_daily_summary AS
SELECT
    date_trunc('day', ts)::date AS day,
    SUM(llm_cost)         AS llm_cost,
    SUM(embedding_cost)   AS embedding_cost,
    SUM(total_cost)       AS total_cost,
    SUM(total_tokens + embedding_tokens) AS total_tokens,
    COUNT(DISTINCT trace_id) AS trace_count
FROM v_observation_enriched
GROUP BY 1;


-- Per-project monthly rollup.
CREATE OR REPLACE VIEW v_project_monthly AS
SELECT
    date_trunc('month', ts)::date AS month,
    project_id,
    SUM(total_cost) AS total_cost,
    SUM(total_tokens + embedding_tokens) AS total_tokens,
    COUNT(DISTINCT trace_id) AS trace_count
FROM v_observation_enriched
GROUP BY 1, 2;


-- Per-user monthly rollup, joined to org info for display.
CREATE OR REPLACE VIEW v_user_monthly AS
SELECT
    date_trunc('month', ts)::date AS month,
    user_id,
    user_name,
    organization,
    SUM(total_cost) AS total_cost,
    SUM(total_tokens + embedding_tokens) AS total_tokens,
    COUNT(DISTINCT trace_id) AS trace_count
FROM v_observation_enriched
WHERE user_id IS NOT NULL
GROUP BY 1, 2, 3, 4;


-- Per-organization monthly rollup.
CREATE OR REPLACE VIEW v_org_monthly AS
SELECT
    date_trunc('month', ts)::date AS month,
    organization,
    SUM(total_cost) AS total_cost,
    SUM(total_tokens + embedding_tokens) AS total_tokens,
    COUNT(DISTINCT user_id)  AS user_count,
    COUNT(DISTINCT trace_id) AS trace_count
FROM v_observation_enriched
WHERE organization IS NOT NULL
GROUP BY 1, 2;


-- Per-agent monthly rollup with latency stats.
CREATE OR REPLACE VIEW v_agent_monthly AS
SELECT
    date_trunc('month', ts)::date AS month,
    agent_name,
    SUM(total_cost) AS total_cost,
    SUM(total_tokens + embedding_tokens) AS total_tokens,
    COUNT(*) AS call_count,
    AVG(latency) AS avg_latency,
    -- p95 latency without indexes — small per-month groups so OK.
    PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency) AS p95_latency
FROM v_observation_enriched
WHERE agent_name IS NOT NULL
GROUP BY 1, 2;


-- Per-agent daily rollup for the Agents page time-series.
CREATE OR REPLACE VIEW v_agent_daily AS
SELECT
    date_trunc('day', ts)::date AS day,
    agent_name,
    SUM(total_cost) AS total_cost,
    SUM(total_tokens + embedding_tokens) AS total_tokens,
    COUNT(*) AS call_count,
    AVG(latency) AS avg_latency
FROM v_observation_enriched
WHERE agent_name IS NOT NULL
GROUP BY 1, 2;


-- Token-type breakdown — powers the token mix donut.
CREATE OR REPLACE VIEW v_token_mix_monthly AS
SELECT
    date_trunc('month', ts)::date AS month,
    SUM(input_tokens)     AS input_tokens,
    SUM(output_tokens)    AS output_tokens,
    SUM(input_cache_read) AS cache_tokens,
    SUM(embedding_tokens) AS embedding_tokens,
    SUM(output_reasoning) AS reasoning_tokens,
    SUM(input_audio + output_audio) AS audio_tokens
FROM v_observation_enriched
GROUP BY 1;
