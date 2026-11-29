"""Typed events on the Northstar scenario: absences, a contractor start day and client requests.

Covers the structured facts the chat extracts (resolved to an event by code), the model built for
each event, the chat route (scripted orchestrator), and the real endpoints (state, run, approval
gate, outcome). No real model is called.
"""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import BaseMessage

from agents import chat_roles, llm
from app import app
from datahub import event_twin, scenario_twin, typed_events
from datahub.event_twin import ClientRequest, EventError, LeaveEvent, NoImpactError
from datahub.scenario_twin import ScenarioEvent
from orchestration.chat_runner import prepare_ask, stream_ask
from twin import solver
from twin.seed import get_twin

client = TestClient(app, raise_server_exceptions=False)
PRESET = scenario_twin.SCENARIO_PRESET_ID


def person(name: str, **kw: Any) -> dict[str, Any]:
    return {"person": name, "start_day": None, "end_day": None, "start": None, "days": None,
            "from_day": None, **kw}  # fmt: skip


def request(account: str, title: str, skill: str, days: int, due: int, amount: int) -> dict:
    return {"account": account, "title": title, "skill": skill, "days": days, "due_day": due,
            "due": None, "amount": amount}  # fmt: skip


def vertex(skill: str = "backend", days: int = 2, due: int = 5, amount: int = 100) -> dict:
    return request("Vertex Foods", "X", skill, days, due, amount)


def plans_of(spec: dict[str, Any]) -> dict[str, Any]:
    event = typed_events.resolve_spec(spec)
    twin = typed_events.build_twin(event)
    return {p.id: p for p in solver.all_plans(twin, typed_events.preset_id_for(event))}


def double_books(plan: Any) -> bool:
    return any("Double-books" in v for v in plan.violatedConstraints)


def met(plan: Any, milestone: str) -> bool:
    return next(d.met for d in plan.deadlines if milestone in d.name)


# ---- the eight demo events -------------------------------------------------------------------


def test_dana_sick_for_four_days_breaks_project_a_unless_the_contractor_steps_in() -> None:
    plans = plans_of({"people": [person("Dana Reyes", start_day=1, end_day=4)]})
    assert not met(plans["plan-wait"], "Project A")
    assert double_books(plans["plan-backup"])  # double-books Marcus on the hotfix
    assert met(plans["plan-contractor"], "Project A") and plans["plan-contractor"].invoiceEligible
    assert plans["plan-contractor"].incrementalCost == 1500


def test_the_qa_engineer_out_gets_a_cover_from_the_company_records() -> None:
    event = typed_events.resolve_spec({"people": [person("Quinn Okafor", start_day=3, end_day=6)]})
    twin = typed_events.build_twin(event)
    cover = twin.people[-1]
    assert len(twin.people) == 5 and "qa" in cover.skills and cover.kind == "employee"
    assert "only cover" in twin.presets[0].description and cover.name in twin.presets[0].description
    plans = {p.id: p for p in solver.all_plans(twin, PRESET)}
    assert not met(plans["plan-wait"], "Project A")  # QA is back on day 7, after the day-6 date
    assert met(plans["plan-backup"], "Project A")


def test_marcus_out_during_his_booked_days_puts_the_billing_hotfix_at_risk() -> None:
    plans = plans_of({"people": [person("Marcus Lee", start_day=2, end_day=4)]})
    assert not met(plans["plan-wait"], "Project B")  # his booking on days 2-3 is released
    assert met(plans["plan-contractor"], "Project B") and plans["plan-contractor"].incrementalCost
    assert all(met(p, "Project A") for p in plans.values())


@pytest.mark.parametrize(("start", "end"), [(1, 1), (6, 8)])
def test_marcus_out_on_days_he_has_no_work_disrupts_nothing(start: int, end: int) -> None:
    spec = {"people": [person("Marcus Lee", start_day=start, end_day=end)]}
    with pytest.raises(NoImpactError):
        typed_events.build_twin(typed_events.resolve_spec(spec))


def test_a_contractor_start_day_alone_changes_nothing_and_says_so() -> None:
    event = typed_events.resolve_spec({"people": [person("Priya Nair", from_day=4)]})
    assert isinstance(event, ScenarioEvent) and event.absences[0].endDay == 3
    with pytest.raises(NoImpactError) as caught:
        typed_events.build_twin(event)
    assert "contractor" in str(caught.value) and "who is out" in str(caught.value)


def test_a_late_contractor_together_with_the_developer_out_misses_project_a() -> None:
    spec = {"people": [person("Dana Reyes", start_day=1, end_day=5), person("Priya", from_day=3)]}
    event = typed_events.resolve_spec(spec)
    twin = typed_events.build_twin(event)
    assert [(u.personId, u.startDay, u.endDay) for u in twin.presets[0].event.unavailable] == [
        ("PER-DEV1", 1, 5),
        ("PER-CTR", 1, 2),
    ]
    plans = plans_of(spec)
    assert not any(met(p, "Project A") for p in plans.values())
    assert double_books(plans["plan-backup"])


@pytest.mark.parametrize(
    ("account", "title", "skill", "days", "due", "amount", "new_account"),
    [
        ("Harbor Logistics", "Rush data-migration script", "backend", 3, 7, 4500, False),
        ("Orbit Retail", "Fraud screening", "integration", 4, 9, 7000, False),
        ("Vertex Foods", "API connector", "integration", 2, 5, 3000, True),
    ],
)
def test_new_client_work_competes_for_the_same_developers(
    account: str, title: str, skill: str, days: int, due: int, amount: int, new_account: bool
) -> None:
    spec = {"request": request(account, title, skill, days, due, amount)}
    event = typed_events.resolve_spec(spec)
    twin = typed_events.build_twin(event)
    names = {c.name for c in twin.customers}
    assert (account in names) is new_account  # known clients keep their seed name
    assert ("Vertex Foods" in names) is (account == "Vertex Foods")
    demand = twin.presets[0].event.demand
    assert demand is not None and demand.invoice.amount == amount and demand.task.days == days
    assert demand.milestone.dueDay == due
    plans = {p.id: p for p in solver.all_plans(twin, PRESET)}
    assert double_books(plans["plan-backup"])  # reassigning Marcus breaks the hotfix
    assert met(plans["plan-contractor"], title)


def test_the_two_day_connector_cannot_wait_for_the_developer() -> None:
    plans = plans_of(
        {"request": request("Vertex Foods", "API connector", "integration", 2, 5, 3000)}
    )
    assert not met(plans["plan-wait"], "API connector") and not plans["plan-wait"].invoiceEligible


def test_a_request_can_be_combined_with_an_absence() -> None:
    spec = {
        "people": [person("Dana Reyes", start_day=1, end_day=3)],
        "request": request("Orbit Retail", "Fraud screening", "integration", 4, 9, 7000),
    }
    twin = typed_events.build_twin(typed_events.resolve_spec(spec))
    event = twin.presets[0].event
    assert event.demand is not None and event.unavailable[0].personId == "PER-DEV1"
    assert "Dana Reyes is out on days 1 to 3" in twin.presets[0].label


def test_the_seed_company_is_never_changed_by_an_event() -> None:
    before = get_twin().model_dump_json()
    plans_of({"request": request("Vertex Foods", "API connector", "integration", 2, 5, 3000)})
    plans_of({"people": [person("Quinn Okafor", start_day=3, end_day=6)]})
    assert get_twin().model_dump_json() == before and len(get_twin().people) == 4


# ---- which company model an event runs on ----------------------------------------------------


@pytest.mark.parametrize(
    ("typed", "expected"),
    [
        ("Dana Reyes", "PER-DEV1"),
        ("dana", "PER-DEV1"),
        ("Priya", "PER-CTR"),
        ("Priya the contractor", "PER-CTR"),
        ("Priya Nair (contractor)", "PER-CTR"),
        ("Quinn", "PER-QA"),
        ("Camila Kamara", None),
        ("Priya Shah", None),
        ("", None),
    ],
)
def test_names_are_matched_to_the_scenario_team(typed: str, expected: str | None) -> None:
    assert scenario_twin.match_person(typed) == expected


def test_one_other_employee_out_still_runs_on_the_company_database() -> None:
    event = typed_events.resolve_spec({"people": [person("Camila Kamara", days=6)]})
    assert isinstance(event, LeaveEvent) and event.workingDays == 6
    by_days = typed_events.resolve_spec(
        {"people": [person("Camila Kamara", start_day=3, end_day=6)]}
    )
    assert isinstance(by_days, LeaveEvent) and by_days.workingDays == 4
    assert by_days.startDate == event_twin.working_calendar()[2]


def test_a_request_from_another_account_on_file_runs_on_the_company_database() -> None:
    spec = {"request": request("Harbor Foundry Systems", "Rush job", "backend", 3, 8, 4000)}
    event = typed_events.resolve_spec(spec)
    assert isinstance(event, ClientRequest) and event.days == 3
    assert event.dueDate == event_twin.working_calendar()[7]


@pytest.mark.parametrize(
    ("spec", "message"),
    [
        ({}, "Who is out"),
        ({"people": [person("Dana Reyes")]}, "When is Dana Reyes out"),
        ({"people": [person("Dana Reyes", start_day=3)]}, "For how many days"),
        ({"people": [person("Dana Reyes", start_day=5, end_day=2)]}, "make sense"),
        ({"people": [person("Dana Reyes", from_day=1)]}, "start day between"),
        ({"people": [person("Camila", days=3)]}, "More than one"),
        ({"people": [person("Nobody Atall", days=3)]}, "could not find"),
        ({"people": [person("Camila Kamara", from_day=3)]}, "not part of the Northstar"),
        (
            {"people": [person("Dana Reyes", days=2), person("Camila Kamara", days=2)]},
            "only from the Northstar scenario team",
        ),
        (
            {"people": [person("Camila Kamara", days=2)],
             "request": request("Vertex Foods", "X", "backend", 2, 5, 100)},
            "not one of them",
        ),
        (
            {"people": [person("Dana Reyes", days=2)],
             "request": request("Harbor Foundry Systems", "X", "backend", 2, 5, 100)},
            "one at a time",
        ),
        ({"request": vertex(skill="kubernetes")}, "backend, integration"),
        ({"request": vertex(days=12)}, "could not read the request"),
        ({"request": vertex(due=40)}, "could not read the request"),
        ({"request": vertex(amount=0)}, "could not read the request"),
        ({"request": {**vertex(), "due_day": None}}, "By which day"),
    ],
)  # fmt: skip
def test_events_that_cannot_be_modelled_get_a_safe_explanation(
    spec: dict[str, Any], message: str
) -> None:
    with pytest.raises(EventError) as caught:
        typed_events.build_twin(typed_events.resolve_spec(spec))
    assert message in str(caught.value)


# ---- the chat route (scripted orchestrator) --------------------------------------------------


def route(event: dict[str, Any]) -> str:
    return json.dumps({"mode": "event", "event": event})


def ask(model: llm.ScriptedChatModel, question: str = "x", history: Any = ()) -> dict[str, Any]:
    async def collect() -> list[tuple[str, dict[str, Any]]]:
        prepared = prepare_ask(question, list(history), model=model)
        return [e async for e in stream_ask(prepared)]

    events = asyncio.run(collect())
    return [d for n, d in events if n == "answer"][0]


def wire(people: list[dict[str, Any]] | None = None, req: dict[str, Any] | None = None) -> str:
    return route({"people": people or [], "request": req})


def test_a_reported_absence_becomes_a_scenario_event() -> None:
    people = [{"person": "Dana Reyes", "start_day": 1, "end_day": 4}]
    answer = ask(llm.ScriptedChatModel(responses=[wire(people)]))
    assert answer["mode"] == "event"
    assert answer["event"] == {
        "kind": "scenario",
        "absences": [{"personId": "PER-DEV1", "startDay": 1, "endDay": 4}],
        "request": None,
    }
    assert "Northstar scenario" in answer["text"]


def test_a_reported_request_becomes_a_scenario_event_with_a_new_account() -> None:
    req = {"account": "Vertex Foods", "title": "API connector", "skill": "integration",
           "days": 2, "due_day": 5, "amount": 3000}  # fmt: skip
    answer = ask(llm.ScriptedChatModel(responses=[wire(req=req)]))
    assert answer["event"]["request"]["accountName"] == "Vertex Foods"
    assert answer["event"]["request"]["dueDay"] == 5 and answer["event"]["absences"] == []


def test_another_employee_out_still_returns_the_database_leave() -> None:
    answer = ask(
        llm.ScriptedChatModel(responses=[wire([{"person": "Camila Kamara", "working_days": 6}])])
    )
    assert answer["mode"] == "event" and set(answer["event"]) == {
        "personId",
        "startDate",
        "workingDays",
    }


def test_a_contractor_constraint_alone_is_explained_not_run() -> None:
    answer = ask(
        llm.ScriptedChatModel(responses=[wire([{"person": "Priya Nair", "available_from_day": 4}])])
    )
    assert answer["mode"] == "clarify" and "event" not in answer
    assert "who is out" in answer["text"]


def test_the_conversation_can_add_the_contractor_to_an_earlier_absence() -> None:
    people = [
        {"person": "Dana Reyes", "start_day": 1, "end_day": 4},
        {"person": "Priya Nair", "available_from_day": 4},
    ]
    history = [("user", "Dana Reyes just called in sick for the first four working days."),
               ("assistant", "Dana Reyes is out on days 1 to 4.")]  # fmt: skip
    model = llm.ScriptedChatModel(responses=[wire(people)])
    answer = ask(model, "Our contractor Priya Nair can't start before day 4.", history)
    assert [a["personId"] for a in answer["event"]["absences"]] == ["PER-DEV1", "PER-CTR"]
    assert "User: Dana Reyes just called in sick" in model.prompts[0]  # the orchestrator sees it


@pytest.mark.parametrize(
    "bad",
    [
        route({"people": [], "request": None}),
        route({"people": "Dana", "request": None}),
        route({"people": [{"person": ""}], "request": None}),
        route({"people": [{"person": "Dana", "start_day": True}], "request": None}),
        route({"people": [{"person": "Dana", "end_day": "4"}], "request": None}),
        route({"people": [{"person": "Dana"}] * 9}),
        route({"people": [], "request": {"account": "A", "title": "T"}}),
        route({"people": [], "request": "a request"}),
        route({"request": {"account": "A", "title": "T", "skill": "qa", "days": [1]}}),
    ],
)
def test_a_malformed_event_route_is_refused(bad: str) -> None:
    async def collect() -> list[tuple[str, dict[str, Any]]]:
        prepared = prepare_ask("x", [], model=llm.ScriptedChatModel(responses=[bad]))
        return [e async for e in stream_ask(prepared)]

    events = asyncio.run(collect())
    assert [d for n, d in events if n == "failed"][0]["code"] == "InvalidModelOutput"
    assert "answer" not in [n for n, _ in events]


def test_the_orchestrator_prompt_names_the_team_skills_and_the_day_rule() -> None:
    system = str(
        chat_roles.build_orchestrator_messages("q", [], "2026-12-01", "Tuesday")[0].content
    )
    for needle in ("Dana Reyes", "Priya Nair", "available_from_day", "backend, integration, qa",
                   "request", "Day N", 'mode "event"'):  # fmt: skip
        assert needle in system


# ---- the endpoints ---------------------------------------------------------------------------


def fake_model() -> llm.ScriptedChatModel:
    def respond(messages: list[BaseMessage]) -> str:
        role = re.match(r"You are the (.+?) for Northstar", str(messages[0].content))
        assert role, "unexpected system prompt"
        if role.group(1) == "Planner":
            return json.dumps({"recommendedPlanId": "plan-contractor", "rationale": "Cover it."})
        return f"{role.group(1)} says the situation is understood."

    return llm.ScriptedChatModel(responder=respond)


def sse(text: str) -> list[tuple[str, dict[str, Any]]]:
    out = []
    for block in text.strip().split("\n\n"):
        lines = block.split("\n")
        out.append((lines[0][7:], json.loads(lines[1][6:])))
    return out


DANA: dict[str, Any] = {"kind": "scenario", "request": None,
        "absences": [{"personId": "PER-DEV1", "startDay": 1, "endDay": 4}]}  # fmt: skip
VERTEX: dict[str, Any] = {"kind": "scenario", "absences": [],
          "request": {"accountName": "Vertex Foods", "title": "API connector",
                      "skill": "integration", "days": 2, "dueDay": 5, "amount": 3000}}  # fmt: skip


def test_event_state_returns_the_scenario_model() -> None:
    body = client.post("/api/event/state", json=VERTEX).json()
    assert body["presetId"] == PRESET and body["calendar"][0] == "2026-12-01"
    state = body["state"]
    assert {c["name"] for c in state["customers"]} >= {"Vertex Foods"}
    assert state["presets"][0]["id"] == PRESET and state["presets"][0]["event"]["demand"]


@pytest.mark.parametrize(
    "body",
    [
        {"kind": "scenario"},
        {"kind": "scenario", "absences": []},
        {**DANA, "absences": [{"personId": "PER-DEV1", "startDay": 9, "endDay": 2}]},
        {**DANA, "absences": [{"personId": "PER-NOBODY", "startDay": 1, "endDay": 2}]},
        {**DANA, "absences": [{"personId": "PER-DEV1", "startDay": 1, "endDay": 99}]},
        {**VERTEX, "request": {**VERTEX["request"], "days": 50}},
        {**DANA, "extra": 1},
    ],
)
def test_bad_scenario_events_are_400(body: dict[str, Any]) -> None:
    r = client.post("/api/event/state", json=body)
    assert r.status_code in (400, 422) and "Traceback" not in r.text


def test_a_scenario_event_that_disrupts_nothing_is_a_calm_409() -> None:
    late = {"kind": "scenario", "request": None,
            "absences": [{"personId": "PER-CTR", "startDay": 1, "endDay": 3}]}  # fmt: skip
    r = client.post("/api/event/state", json=late)
    assert r.status_code == 409 and r.json()["code"] == "NoImpact"


def test_the_agent_run_streams_on_the_scenario_model() -> None:
    with llm.override_chat_model(fake_model()):
        r = client.post("/api/run/stream", json={"presetId": PRESET, "event": DANA})
    events = sse(r.text)
    names = [n for n, _ in events]
    assert names[0] == "run_started" and names[-1] == "done"
    done = events[-1][1]
    assert {p["id"] for p in done["plans"]} >= {"plan-wait", "plan-backup", "plan-contractor"}


def test_the_approval_gate_and_outcome_work_on_the_scenario_model() -> None:
    body = {"presetId": PRESET, "event": DANA}
    naive = client.post("/api/execute", json={**body, "approvedPlanId": "plan-backup"})
    assert naive.status_code == 409 and naive.json()["code"] == "PlanRejected"
    ok = client.post("/api/execute", json={**body, "approvedPlanId": "plan-contractor"})
    assert ok.status_code == 200 and ok.json()["applied"] is True
    outcome = client.post(
        "/api/outcome",
        json={**body, "approvedPlanId": "plan-contractor", "twin": ok.json()["twin"]},
    )
    assert outcome.status_code == 200 and outcome.json()["match"] is True


def test_a_scenario_event_needs_the_scenario_preset_id() -> None:
    r = client.post("/api/run/stream", json={"presetId": "dev-out-1-5", "event": DANA})
    assert r.status_code == 400
    r = client.post("/api/run/stream", json={"presetId": "event-leave", "event": DANA})
    assert r.status_code == 400
