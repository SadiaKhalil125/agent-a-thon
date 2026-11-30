# CompanyTwin AI — Agent-a-thon repo

<img width="1886" height="1081" alt="image" src="https://github.com/user-attachments/assets/c31c7308-f48b-43dc-9e8d-dd9ed10692f1" />

**Organizational digital twin** demo for SSI Agent-A-Thon 2026: a fictional company ("Northstar Systems") → something happens (a person is out, a client asks for new work) → a visible multi-agent recovery flow → human approval → verified outcome. Product definition: [docs/PRD.md](./docs/PRD.md).

All company data is fabricated. No real client, customer or SSI data is used anywhere.

## What it does

- **Recovery flow.** An event arrives; five LangGraph agents (Impact, HR/Resource, Finance, Planner, Verifier) explain it and recommend a plan; the Verifier can block unsafe plans; nothing is applied without a human approval; the result is re-checked against what the plan promised.
- **Ask the company.** Plain-language questions are answered by tool-using department agents over a read-only fabricated company database (CRM, engineering, HR, finance, calendar), with the evidence cited.
- **Typed events.** "Camila Kamara is on leave for the next 6 days" in the chat starts the full recovery flow on the real tickets, projects and budget.
- **Simulated webhooks.** Six connected systems (HR, Google Calendar, Slack, travel/Finance, Google Meet + Docs minutes, CRM) post signed events; each is read by code and handed to the same recovery flow. An edited body is refused.

## How it works (one paragraph)

A deterministic solver (`twin/solver.py`) computes **every number**: what an event affects, who is free, what each plan costs, and whether a plan breaks anything. LangGraph agents only **explain and recommend** through one LLM gateway. The Verifier's accept/reject decision comes from the solver, and nothing runs without a human approval. Details: [docs/architecture.md](./docs/architecture.md).

## Demo events to try

Type any of these straight into the chat (days are working days counted from today: "day 1" is today). Events that name these people or these clients run on the Northstar scenario below; one other employee being out, or a request from another account on file, runs on the large company database. Each is grounded in the Northstar seed data (people: **Dana Reyes**, **Marcus Lee**, **Quinn Okafor**, **Priya Nair**; projects: **Project A → Orbit Retail**, **Project B → Harbor Logistics**; deadlines: M-A day 6 / M-B day 4; money: INV-1 $8,000, recovery budget $2,000, contractor $1,500) and stresses a **different** dependency path.

**Absences — someone becomes unavailable**

1. **"Dana Reyes just called in sick for the first four working days."** — The senior dev's payment-gateway integration slips; Project A acceptance (day 6), the Orbit Retail go-live, and the **$8,000** invoice are at risk. The core scenario.
2. **"Quinn Okafor is on jury duty from day 3 to day 6."** — Quinn is the only QA engineer on the team, so acceptance testing stops: waiting misses the day-6 acceptance date and the **$8,000** invoice. The only cover is a QA engineer taken from the company records (the event says so). A single point of failure the dev scenarios don't show.
3. **"Marcus Lee is pulled onto an urgent on-call rotation for days 2 to 4."** — Shifts the story to **Harbor Logistics**: Marcus's booked days on the billing hotfix (due day 4) are released, so waiting or handing it to Dana misses day 4 and only the contractor saves it. He is also Dana's usual backup, so this shows what a missing backup costs.
4. **"Our contractor Priya Nair can't start before day 4 this week."** — Constrains the "bring in the contractor" option. On its own it disrupts nothing, so the chat says so and asks who is out. Type it **after #1** and the chat combines both (Dana out days 1–4, Priya not before day 4) to watch the **Verifier reject** an infeasible plan and the Planner revise.

**New client work — a paid request lands**

5. **"Harbor Logistics wants a rush data-migration script — about 3 days of work, delivered by day 7, worth $4,500."** — New revenue competing for the same two developers; a staffing-vs-cost trade-off for a different customer.
6. **"Orbit Retail asked us to add fraud screening to the payment integration — roughly 4 days, due day 9, they'll pay $7,000."** — A second Orbit upsell stacked on Project A: take the money without breaking the day-6 commitment?
7. **"A new client, Vertex Foods, needs a 2-day API connector by day 5 for $3,000."** — A brand-new account and project; shows the twin absorbing net-new work and finding who's free.

**The hard one — agents checking each other**

8. **"Dana Reyes is out days 1 to 5 and Priya the contractor can only start on day 3."** — Two constraints at once; not every commitment can be met, so the Verifier pushes back, the Planner revises, and you see the full investigate → plan → approve loop.

**Questions for the Ask side (no recovery, answered from the data)**

- **"Which customers are relying on work due this week?"**
- **"What's our exposure if Project A's acceptance slips?"**
- **"How much recovery budget do we have, and what does the contractor cost?"**

More questions about the same people and projects (answered from the company database, cited; they use the same names as the events above):

- **"Which open tickets does Dana Reyes have, and when are they due?"**
- **"What is Quinn Okafor assigned to, and on which projects?"**
- **"Is Priya Nair available this week?"** (the data shows her approved leave dates)
- **"Which projects are due this week, and who is working on them?"**
- **"Who is on leave this week, and which active projects do they have open tickets on?"**
- **"Which invoices belong to Project A: Payment Integration, and what is their status?"**
- **"What does Orbit Retail have open with us: projects, commitments and invoices?"**
- **"Which tickets does Marcus Lee have that are due in the next three days?"**

**Reported events with no recovery plan — an impact report instead**

Resignations, budget cuts, a client leaving and outages have no recovery model yet. Typing one does not start the recovery flow; the analysts look up what it touches in the data and the answer is a cited, read-only impact report that says no plan was computed:

- **"Dana Reyes has resigned."** — her open tickets and projects, the commitments and invoices on them, her team and skills.
- **"Orbit Retail is cancelling their contract."** — their projects, open invoices and receivables, and the people allocated to them.
- **"Engineering's budget is cut by 20% next month."** — current budget and spend by month and any over-budget months (facts only, no advice).
- **"The payment gateway has been down since this morning."** — the data has no uptime records, so expect "no data for that" plus the projects and customers that depend on payments.

(These impact reports have not been run against the real model yet; treat the wording of the answers as unverified.)

Suggested run order: lead with **#1** (clean, high-stakes), then **#8** (pushback/revision), and finish on a new-work event (**#5** or **#6**) so judges see both "something broke" and "a new opportunity" handled by the same twin.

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
