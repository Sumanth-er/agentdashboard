"""Populate the dashboard tables with realistic-looking sample data.

Usage:
    python inject_sample_data.py                 # default volume
    python inject_sample_data.py --traces 2000   # custom volume

Re-running TRUNCATES the dashboard tables first.
"""
from __future__ import annotations

import argparse
import json
import os
import random
import uuid
from datetime import datetime, timedelta, timezone

import psycopg2
from psycopg2.extras import execute_batch
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/agent_dashboard"
)

ORGANIZATIONS = ["Acme Corp", "Globex", "Initech", "Umbrella", "Hooli"]
PROJECTS_PER_ORG = ["analytics", "support-bot", "doc-gen", "data-pipeline", "code-review"]
AGENT_NAMES = [
    "researcher", "writer", "summarizer", "translator", "coder",
    "reviewer", "planner", "extractor", "classifier", "embedder",
]
EMBEDDING_AGENTS = {"embedder", "extractor"}
USER_FIRST = ["alice", "bob", "carol", "dave", "eve", "frank", "grace", "heidi", "ivan", "judy",
              "ken", "lisa", "mike", "nora", "owen"]


def rand_ts(start: datetime, end: datetime) -> datetime:
    delta = end - start
    return start + timedelta(seconds=random.randint(0, int(delta.total_seconds())))


def make_users(n: int) -> list[dict]:
    users = []
    for i in range(n):
        org = random.choice(ORGANIZATIONS)
        users.append({
            "user_id": f"u_{i:03d}",
            "user_name": f"{random.choice(USER_FIRST)}_{i}",
            "organization": org,
            "project_name": random.choice(PROJECTS_PER_ORG),
        })
    return users


def gen_observation(trace_id: str, project_id: str, ts: datetime) -> tuple[dict, dict]:
    agent = random.choice(AGENT_NAMES)
    is_embedding = agent in EMBEDDING_AGENTS

    if is_embedding:
        emb_tokens = random.randint(100, 5000)
        emb_cost = round(emb_tokens * 0.00002, 6)
        input_tokens = 0
        output_tokens = 0
        input_cost = 0
        output_cost = 0
        total_cost = 0
        cache_read = 0
        reasoning = 0
    else:
        input_tokens = random.randint(200, 8000)
        output_tokens = random.randint(50, 2000)
        cache_read = random.randint(0, input_tokens // 3)
        reasoning = random.randint(0, output_tokens // 4) if random.random() < 0.3 else 0
        input_cost = round(input_tokens * 0.000003, 6)
        output_cost = round(output_tokens * 0.000015, 6)
        total_cost = round(input_cost + output_cost, 6)
        emb_tokens = 0
        emb_cost = 0

    latency = round(random.uniform(0.2, 8.0), 3)
    obs_id = f"obs_{uuid.uuid4().hex[:12]}"

    obs = {
        "observation_id": obs_id,
        "trace_id": trace_id,
        "project_id": project_id,
        "name": agent,
        "type": "EMBEDDING" if is_embedding else "GENERATION",
        "timestamp": ts,
        "input": "(sample input)",
        "output": "(sample output)",
        "metadata": json.dumps({"model": "claude-opus-4-7" if not is_embedding else "voyage-3"}),
        "cost": float(total_cost + emb_cost),
        "latency": latency,
        "token": json.dumps({"input": input_tokens, "output": output_tokens}),
    }
    cost = {
        "trace_id": trace_id,
        "observation_id": obs_id,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "total_tokens": input_tokens + output_tokens,
        "input_cache_read": cache_read,
        "input_audio": 0,
        "output_audio": 0,
        "output_reasoning": reasoning,
        "input_cost": float(input_cost),
        "output_cost": float(output_cost),
        "total_cost": float(total_cost),
        "embedding_cost": float(emb_cost),
        "embedding_token": emb_tokens,
    }
    return obs, cost


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--traces", type=int, default=1500, help="number of traces to generate")
    parser.add_argument("--users", type=int, default=15, help="number of users to generate")
    parser.add_argument("--months", type=int, default=12, help="months of history")
    args = parser.parse_args()

    conn = psycopg2.connect(DATABASE_URL)
    conn.autocommit = False
    cur = conn.cursor()

    print("Truncating existing data...")
    cur.execute("TRUNCATE observations, traces, observation_cost_tokens, user_org_info;")

    # Users + org info.
    users = make_users(args.users)
    print(f"Inserting {len(users)} users...")
    execute_batch(cur,
        "INSERT INTO user_org_info(user_id,user_name,organization,project_name) VALUES (%(user_id)s,%(user_name)s,%(organization)s,%(project_name)s)",
        users,
    )

    now = datetime.now(timezone.utc)
    start = now - timedelta(days=args.months * 30)

    traces_rows: list[dict] = []
    obs_rows: list[dict] = []
    cost_rows: list[dict] = []

    print(f"Generating {args.traces} traces...")
    for i in range(args.traces):
        u = random.choice(users)
        ts = rand_ts(start, now)
        trace_id = f"tr_{uuid.uuid4().hex[:12]}"
        project_id = u["project_name"]
        n_obs = random.randint(2, 8)

        trace_cost = 0.0
        trace_latency = 0.0
        obs_ids: list[str] = []

        for _ in range(n_obs):
            obs_ts = ts + timedelta(seconds=random.randint(0, 60))
            obs, cost = gen_observation(trace_id, project_id, obs_ts)
            obs_rows.append(obs)
            cost_rows.append(cost)
            obs_ids.append(obs["observation_id"])
            trace_cost += obs["cost"]
            trace_latency += obs["latency"]

        traces_rows.append({
            "trace_id": trace_id,
            "project_id": project_id,
            "name": f"trace-{i}",
            "timestamp": ts,
            "user_id": u["user_id"],
            "session_id": f"sess_{random.randint(1, 200)}",
            "public": False,
            "input": "(sample)",
            "output": "(sample)",
            "metadata": json.dumps({}),
            "created_at": ts,
            "updated_at": ts,
            "observations": obs_ids,
            "scores": json.dumps({}),
            "total_cost": round(trace_cost, 6),
            "latency": round(trace_latency, 3),
            "html_path": None,
        })

    print(f"Inserting {len(traces_rows)} traces...")
    execute_batch(cur,
        """INSERT INTO traces(trace_id,project_id,name,"timestamp",user_id,session_id,public,
            input,output,metadata,created_at,updated_at,observations,scores,total_cost,latency,html_path)
           VALUES (%(trace_id)s,%(project_id)s,%(name)s,%(timestamp)s,%(user_id)s,%(session_id)s,%(public)s,
            %(input)s,%(output)s,%(metadata)s,%(created_at)s,%(updated_at)s,%(observations)s,%(scores)s,
            %(total_cost)s,%(latency)s,%(html_path)s)""",
        traces_rows, page_size=500,
    )

    print(f"Inserting {len(obs_rows)} observations...")
    execute_batch(cur,
        """INSERT INTO observations(observation_id,trace_id,project_id,name,type,"timestamp",
            input,output,metadata,cost,latency,token)
           VALUES (%(observation_id)s,%(trace_id)s,%(project_id)s,%(name)s,%(type)s,%(timestamp)s,
            %(input)s,%(output)s,%(metadata)s,%(cost)s,%(latency)s,%(token)s)""",
        obs_rows, page_size=1000,
    )

    print(f"Inserting {len(cost_rows)} cost rows...")
    execute_batch(cur,
        """INSERT INTO observation_cost_tokens(trace_id,observation_id,input_tokens,output_tokens,
            total_tokens,input_cache_read,input_audio,output_audio,output_reasoning,
            input_cost,output_cost,total_cost,embedding_cost,embedding_token)
           VALUES (%(trace_id)s,%(observation_id)s,%(input_tokens)s,%(output_tokens)s,
            %(total_tokens)s,%(input_cache_read)s,%(input_audio)s,%(output_audio)s,%(output_reasoning)s,
            %(input_cost)s,%(output_cost)s,%(total_cost)s,%(embedding_cost)s,%(embedding_token)s)""",
        cost_rows, page_size=1000,
    )

    conn.commit()
    cur.close()
    conn.close()
    print("Done.")


if __name__ == "__main__":
    main()
