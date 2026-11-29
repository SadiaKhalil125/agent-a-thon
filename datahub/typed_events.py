"""Typed events: which company model a reported event runs on, and how the words become an event.

Two company models exist:

* the **Northstar scenario** (`scenario_twin`): the hand-built story with Dana, Marcus, Quinn,
  Priya, Project A (Orbit Retail) and Project B (Harbor Logistics). An event that names one of
  those people, one of those clients, or a brand-new client runs here.
* the **company database** (`event_twin`): the large fabricated company. A single other employee
  who is out, or a request from another account on file, runs here.

`resolve_spec` reads the structured facts the chat orchestrator extracted (names, day numbers,
the request) and picks the model by code; no model call happens here. Anything it cannot place
becomes an `EventError` whose message is safe to show.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from datahub import db, event_twin
from datahub.event_twin import (
    HORIZON,
    ClientRequest,
    EventError,
    LeaveEvent,
    NoImpactError,
    day_number,
    working_calendar,
)
from datahub.scenario_twin import (
    SCENARIO_PRESET_ID,
    ScenarioAbsence,
    ScenarioEvent,
    ScenarioRequest,
    build_scenario_twin,
    match_customer,
    match_person,
    roster,
    seed_skills,
)
from twin.model import Twin

AnyEvent = LeaveEvent | ClientRequest | ScenarioEvent


def preset_id_for(event: AnyEvent) -> str:
    if isinstance(event, ScenarioEvent):
        return SCENARIO_PRESET_ID
    return event_twin.preset_id_for(event)


def build_twin(event: AnyEvent) -> Twin:
    if isinstance(event, ScenarioEvent):
        return build_scenario_twin(event)
    return event_twin.build_twin(event)


# ---- reading the extracted facts --------------------------------------------------------------


def _parse_date(text: str, calendar: list[date]) -> int:
    try:
        when = date.fromisoformat(text)
    except ValueError:
        raise EventError("I could not read the start date. Please give it as YYYY-MM-DD.") from None
    if when < calendar[0]:
        raise EventError("The event starts in the past; give a date from today onward.")
    day = day_number(calendar, when)
    if day is None:
        raise EventError(f"That date is after the {HORIZON} working days that are planned.")
    return day


def _days(item: dict[str, Any], calendar: list[date]) -> tuple[int, int]:
    """First and last working day of the absence (day 1 is today)."""
    who = str(item.get("person", "that person"))
    from_day = item.get("from_day")
    if from_day is not None:
        if not 2 <= from_day <= HORIZON + 1:
            raise EventError(f"Please give a start day between 2 and {HORIZON + 1} for {who}.")
        return 1, min(from_day - 1, HORIZON)
    start = item.get("start_day")
    if start is None and item.get("start"):
        start = _parse_date(str(item["start"]), calendar)
    end = item.get("end_day")
    count = item.get("days")
    if start is None:
        if end is None and count is None:
            raise EventError(f"When is {who} out, and for how many days?")
        start = 1
    if end is None:
        if count is None:
            raise EventError(f"For how many days is {who} out?")
        end = start + count - 1
    if not 1 <= start <= end or start > HORIZON:
        raise EventError(f"I could not make sense of the days for {who}.")
    return start, min(end, HORIZON)


def _request(raw: dict[str, Any], calendar: list[date]) -> tuple[str, ScenarioRequest]:
    due = raw.get("due_day")
    if due is None and raw.get("due"):
        due = _parse_date(str(raw["due"]), calendar)
    if due is None:
        raise EventError("By which day should the work be delivered?")
    try:
        req = ScenarioRequest(
            accountName=str(raw["account"]),
            title=str(raw["title"]),
            skill=str(raw["skill"]).strip().lower(),
            days=raw["days"],
            dueDay=due,
            amount=raw["amount"],
        )
    except (ValueError, KeyError, TypeError):
        raise EventError(
            "I could not read the request. I need the client, the work, the days of effort, "
            "the due day and the amount (1 to 10 days, due within the next 20 working days)."
        ) from None
    return req.accountName.strip(), req


def resolve_spec(spec: dict[str, Any]) -> AnyEvent:
    """Turn the extracted facts into an event on the right company model."""
    calendar = working_calendar()
    people = spec.get("people") or []
    request_raw = spec.get("request")

    resolved: list[tuple[str, dict[str, Any]]] = []
    for item in people:
        seed_id = match_person(str(item.get("person", "")))
        resolved.append((seed_id or "", item))

    if request_raw is not None:
        account, req = _request(request_raw, calendar)
        db_account = None
        if match_customer(account) is None:
            rows = db.query("SELECT id FROM accounts WHERE lower(name) = lower(?)", (account,))
            db_account = rows[0]["id"] if rows else None
        if db_account is not None:
            if people:
                raise EventError(
                    "I can combine absences with a request only for Orbit Retail, Harbor "
                    "Logistics or a new client. Please send them one at a time."
                )
            try:
                return ClientRequest(
                    kind="demand",
                    accountId=db_account,
                    title=req.title,
                    skill=req.skill,
                    days=req.days,
                    dueDate=calendar[req.dueDay - 1],
                    amount=req.amount,
                )
            except ValueError:
                raise EventError("I could not read the details of that request.") from None
        if req.skill not in seed_skills():
            raise EventError(
                f"I can staff {', '.join(seed_skills())} work. Please describe the request with "
                "one of those skills."
            )
        return ScenarioEvent(
            kind="scenario",
            absences=_scenario_absences(resolved, calendar),
            request=req,
        )

    if not resolved:
        raise EventError("Who is out, and for how long?")

    if all(seed_id for seed_id, _ in resolved):
        return ScenarioEvent(
            kind="scenario", absences=_scenario_absences(resolved, calendar), request=None
        )
    if len(resolved) == 1:
        return _leave_from_database(resolved[0][1], calendar)
    names = ", ".join(n for n, _ in roster())
    raise EventError(
        f"I can combine several people only from the Northstar scenario team ({names})."
    )


def _scenario_absences(
    resolved: list[tuple[str, dict[str, Any]]], calendar: list[date]
) -> list[ScenarioAbsence]:
    out: list[ScenarioAbsence] = []
    names = ", ".join(n for n, _ in roster())
    for seed_id, item in resolved:
        if not seed_id:
            raise EventError(
                f"I can combine a request with absences only for the Northstar scenario team "
                f"({names}); '{item.get('person')}' is not one of them."
            )
        first, last = _days(item, calendar)
        out.append(ScenarioAbsence(personId=seed_id, startDay=first, endDay=last))
    return out


def _leave_from_database(item: dict[str, Any], calendar: list[date]) -> LeaveEvent:
    """One employee from the company database is out: the database-backed leave event."""
    if item.get("from_day") is not None:
        raise EventError(
            f"'{item.get('person')}' is not part of the Northstar scenario, so a contractor "
            "start day does not apply. Tell me when they are out instead."
        )
    if item.get("start_day") is None and item.get("end_day") is None:
        days = item.get("days")
        if days is None:
            raise EventError(f"For how many working days is {item.get('person')} out?")
        return event_twin.resolve_leave(
            str(item.get("person", "")),
            item.get("start") or None,
            int(days),
        )
    first, last = _days(item, calendar)
    leave = event_twin.resolve_leave(str(item.get("person", "")), None, 1)
    return LeaveEvent(
        personId=leave.personId,
        startDate=calendar[first - 1],
        workingDays=min(last - first + 1, event_twin.MAX_EVENT_DAYS),
    )


def describe(event: AnyEvent, twin: Twin) -> str:
    """One sentence for the chat answer."""
    if isinstance(event, ScenarioEvent):
        return (
            f"{twin.presets[0].label}. Starting the recovery flow on the Northstar scenario "
            "(its people, projects, deadlines and budget)."
        )
    if isinstance(event, ClientRequest):
        return (
            f"{twin.presets[0].label}. Starting the recovery flow on the company's real "
            "tickets, projects and budget."
        )
    calendar = working_calendar()
    first = day_number(calendar, event.startDate) or 1
    last = min(first + event.workingDays - 1, len(calendar))
    return (
        f"{twin.people[0].name} is out for {event.workingDays} working days, from "
        f"{calendar[first - 1].isoformat()} to {calendar[last - 1].isoformat()}. "
        "Starting the recovery flow on the company's real tickets, projects and budget."
    )


__all__ = [
    "AnyEvent",
    "EventError",
    "NoImpactError",
    "build_twin",
    "describe",
    "preset_id_for",
    "resolve_spec",
]
