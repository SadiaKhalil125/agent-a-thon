# CompanyTwin AI — Agent-a-thon repo

**Organizational digital twin** demo for SSI Agent-A-Thon 2026: a fictional company ("Northstar Systems") → something happens (a person is out, a client asks for new work) → a visible multi-agent recovery flow → human approval → verified outcome. Product definition: [docs/PRD.md](./docs/PRD.md).

All company data is fabricated. No real client, customer or SSI data is used anywhere.

## What it does

- **Recovery flow.** An event arrives; five LangGraph agents (Impact, HR/Resource, Finance, Planner, Verifier) explain it and recommend a plan; the Verifier can block unsafe plans; nothing is applied without a human approval; the result is re-checked against what the plan promised.
- **Ask the company.** Plain-language questions are answered by tool-using department agents over a read-only fabricated company database (CRM, engineering, HR, finance, calendar), with the evidence cited.
- **Typed events.** "Camila Kamara is on leave for the next 6 days" in the chat starts the full recovery flow on the real tickets, projects and budget.
- **Simulated webhooks.** Six connected systems (HR, Google Calendar, Slack, travel/Finance, Google Meet + Docs minutes, CRM) post signed events; each is read by code and handed to the same recovery flow. An edited body is refused.

## How it works (one paragraph)

A deterministic solver (`twin/solver.py`) computes **every number**: what an event affects, who is free, what each plan costs, and whether a plan breaks anything. LangGraph agents only **explain and recommend** through one LLM gateway. The Verifier's accept/reject decision comes from the solver, and nothing runs without a human approval. Details: [docs/architecture.md](./docs/architecture.md).

## Stack

Python 3.11+ · FastAPI · LangGraph · LangChain `ChatOpenAI` → LiteLLM-style gateway (server-side only) · vanilla HTML/JS UI (SSE) · SQLite (read-only company data) · Vercel Hobby.

## Where things are

| Path | What |
|---|---|
| `twin/` | Company model, seed loader/validation, deterministic solver |
| `agents/` | LLM factory (`llm.py`), recovery-flow agents (`roles.py`, `nodes.py`), chat agents (`chat_roles.py`, `chat_tools.py`) |
| `orchestration/` | LangGraph state, budget, recovery graph and chat graph, runners |
| `api/` | State, run (SSE), execute/outcome, ask (SSE), event, webhooks, data and security routes |
| `datahub/` | Fabricated company database (generator, read-only access, guarded SQL, query functions) and the builder that turns an event into a company model |
| `integrations/` | Simulated connectors (HRIS, tracker, ERP, CRM, calendar), the six webhook adapters, simulated Google Docs |
| `data/seed/`, `data/company/` | Seed scenario (JSON) and the company database (SQLite) |
| `templates/`, `static/`, `branding.py` | Demo UI |
| `devconsole/` | Developer test console served at `/dev` (local only) |
| `evals/` | Real-model evaluation of the "Ask the company" answers |
| `tests/` | pytest suite |
| `docs/` | Planning docs (source of truth) |

## Quick start

1. `python -m venv .venv` → activate → `pip install -r requirements-dev.txt`
2. Copy `.env.local.example` → `.env.local` and fill in `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` (the legacy `LITELLM_*` names also work). The model name must match what the gateway lists, case-sensitive. The file is gitignored; **never commit or share the key**.
3. `uvicorn app:app` → http://localhost:8000 (restart after backend edits or env changes unless you pass `--reload`)

Checks (run before claiming anything works):

```
ruff check . && ruff format --check . && mypy . && pytest -q
```

If a lint result looks different from CI, run it without the cache: `ruff check . --no-cache`.

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for GitHub, Vercel and troubleshooting.

## Project status

Everything above lives on `main`. What was verified, with real command output, and what has **not** been run is recorded in [docs/memory.md](./docs/memory.md); trust Git and the tests over any status line.

## Docs (read in this order)

1. [docs/PRD.md](./docs/PRD.md): what and why
2. [docs/architecture.md](./docs/architecture.md): how it works
3. [docs/design.md](./docs/design.md): demo UI
4. [docs/rules.md](./docs/rules.md): engineering and AI guardrails
5. [docs/phases.md](./docs/phases.md): build order and `TASK-*` tickets
6. [docs/memory.md](./docs/memory.md): current verified state
7. [docs/contracts.md](./docs/contracts.md): the API contract between the engine and the UI

**AI / implementers:** [AGENTS.md](./AGENTS.md) · **Portal and deadlines:** [HACKATHON.md](./HACKATHON.md) · **UI spec:** [FRONTEND.md](./FRONTEND.md)
