"""Typed events on the hand-built Northstar scenario (Dana, Marcus, Quinn, Priya, Projects A and B).

The seed company (`data/seed/northstar.json`) is the story the demo is built around: Project A
(Orbit Retail, due day 6, an 8,000 USD invoice), Project B (Harbor Logistics, due day 4), a
senior developer, a backup, one QA engineer and a contractor. A typed event that names those people
or those customers runs on this model, so the numbers match what the demo describes. This module
turns such an event into a validated `Twin`: it copies the seed, adds the event as a preset, and
checks that the solver finds something to recover. Everything is derived by code; nothing here calls
a model, and the solver is untouched.

An event is a set of facts, all optional but at least one:

* `absences`: a seed person is unavailable on working days `startDay..endDay`. A contractor who
  "cannot start before day 4" is the same thing: unavailable on days 1 to 3.
* `request`: a client asks for new paid work (`days` of one skill, due on `dueDay`, worth `amount`).
  The client may be one of the two seed customers or a brand-new account.

Day numbers are working-day numbers; day 1 is the company's today (same as `event_twin`).

If the solver needs a backup for a skill nobody else on the seed has (for example a second QA
engineer), a real employee with that skill is taken from the company database and added to the
model, the same way the database-backed events pick their backup.
"""

from __future__ import annotations

import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from datahub import db, event_twin
from datahub.event_twin import (
    HORIZON,
    EventError,
    NoImpactError,
    _person,
    _skills,
    working_calendar,
)
from twin import solver
from twin.model import (
    Commitment,
    Customer,
    DemandEvent,
    DisruptionEvent,
    Invoice,
    Milestone,
    Person,
    Preset,
    PresetSource,
    Project,
    SourceRef,
    Task,
    Twin,
    Unavailability,
)
from twin.seed import get_twin, validate_twin

SCENARIO_PRESET_ID = "event-scenario"
MAX_ABSENCES = 4
MAX_REQUEST_DAYS = 10
NEW_CUSTOMER_ID = "CUST-NEW"
_STOP_WORDS = {"the", "our", "contractor", "contract", "dev", "developer", "engineer"}


class ScenarioAbsence(BaseModel):
    """A seed person is unavailable from working day `startDay` to `endDay` (both included)."""

    model_config = ConfigDict(extra="forbid")

    personId: str = Field(min_length=1, max_length=40)
    startDay: int = Field(ge=1, le=HORIZON)
    endDay: int = Field(ge=1, le=HORIZON)

    @model_validator(mode="after")
    def _ordered(self) -> ScenarioAbsence:
        if self.endDay < self.startDay:
            raise ValueError("endDay is before startDay")
        return self


class ScenarioRequest(BaseModel):
    """A client asks for new work: `days` of `skill` work, due on `dueDay`, worth `amount` USD."""

    model_config = ConfigDict(extra="forbid")

    accountName: str = Field(min_length=1, max_length=60)
    title: str = Field(min_length=1, max_length=80)
    skill: str = Field(min_length=1, max_length=40)
    days: int = Field(ge=1, le=MAX_REQUEST_DAYS)
    dueDay: int = Field(ge=1, le=HORIZON)
    amount: int = Field(ge=1, le=1_000_000)


class ScenarioEvent(BaseModel):
    """Absences and/or a client request on the Northstar scenario."""

    model_config = ConfigDict(extra="forbid")

    kind: Literal["scenario"]
    absences: list[ScenarioAbsence] = Field(default_factory=list, max_length=MAX_ABSENCES)
    request: ScenarioRequest | None = None

    @model_validator(mode="after")
    def _something_happens(self) -> ScenarioEvent:
        if not self.absences and self.request is None:
            raise ValueError("an event needs an absence or a request")
        return self


# ---- the seed's people and customers ---------------------------------------------------------


def _display(person: Person) -> str:
    return person.name.replace("(contractor)", "").strip()


def _tokens(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9]+", text.lower()) if t not in _STOP_WORDS}


def roster() -> list[tuple[str, str]]:
    """(name, role) of every person in the scenario, for prompts and messages."""
    return [(_display(p), p.role) for p in get_twin().people]


def match_person(name: str) -> str | None:
    """The seed person a typed name refers to (full name, first or last name), if exactly one."""
    typed = _tokens(name)
    if not typed:
        return None
    hits = [p.id for p in get_twin().people if typed <= _tokens(_display(p))]
    return hits[0] if len(hits) == 1 else None


def _norm(name: str) -> str:
    return " ".join(re.findall(r"[a-z0-9]+", name.lower().replace("(fictional)", "")))


def match_customer(name: str) -> str | None:
    """The seed customer id for a typed account name, if it is one of the scenario's clients."""
    typed = _norm(name)
    for customer in get_twin().customers:
        if _norm(customer.name) == typed:
            return customer.id
    return None


def seed_skills() -> list[str]:
    return sorted({s for p in get_twin().people for s in p.skills})


# ---- building the model ----------------------------------------------------------------------


def _owner_for(twin: Twin, skill: str) -> Person:
    for person in twin.people:
        if person.kind == "employee" and skill in person.skills:
            return person
    raise EventError(
        f"I can staff {', '.join(seed_skills())} work on this scenario, not '{skill}'. "
        "Please describe the work with one of those skills."
    )


def _demand(twin: Twin, req: ScenarioRequest) -> tuple[DemandEvent, Customer | None]:
    owner = _owner_for(twin, req.skill)
    cid = match_customer(req.accountName)
    new_customer: Customer | None = None
    name = req.accountName.strip()
    if cid is None:
        cid = NEW_CUSTOMER_ID
        new_customer = Customer(
            id=cid, name=name, source=SourceRef(system="crm", externalId="ACC-NEW")
        )
    else:
        name = _norm(twin.customer(cid).name).title()
    return (
        DemandEvent(
            project=Project(id="P-REQ", name=req.title, customerId=cid),
            task=Task(
                id="REQ-1",
                projectId="P-REQ",
                name=req.title,
                type="qa" if req.skill == "qa" else "integration",
                days=req.days,
                dependsOn=(),
                requiredSkill=req.skill,
                defaultAssigneeId=owner.id,
                source=SourceRef(system="tracker", externalId="REQ-1"),
            ),
            milestone=Milestone(
                id="M-REQ",
                projectId="P-REQ",
                name=f"{req.title}: delivery",
                dueDay=req.dueDay,
                gatedByTaskIds=("REQ-1",),
            ),
            commitment=Commitment(
                id="CM-REQ",
                customerId=cid,
                milestoneId="M-REQ",
                description=f"{name}: {req.title} delivered by working day {req.dueDay} "
                "(client request)",
                source=SourceRef(system="crm", externalId="COM-REQ"),
            ),
            invoice=Invoice(
                id="INV-REQ",
                milestoneId="M-REQ",
                amount=req.amount,
                currency="USD",
                description=f"{req.title} invoice, eligible once the milestone is accepted",
                source=SourceRef(system="erp", externalId="INV-REQ"),
            ),
        ),
        new_customer,
    )


def _describe(twin: Twin, absence: ScenarioAbsence) -> str:
    person = twin.person(absence.personId)
    name = _display(person)
    if person.kind == "contractor" and absence.startDay == 1:
        return f"{name} can't start before day {absence.endDay + 1}"
    if absence.startDay == absence.endDay:
        return f"{name} is out on day {absence.startDay}"
    return f"{name} is out on days {absence.startDay} to {absence.endDay}"


def _db_cover(skill: str, taken: set[str]) -> Person:
    """A real employee with `skill` from the company database, to cover work nobody else can."""
    calendar = working_calendar()
    rows = db.query(
        "SELECT e.id, e.name, e.role, e.employment_type, "
        "(SELECT COALESCE(SUM(percent), 0) FROM allocations a WHERE a.employee_id = e.id) AS load "
        "FROM employees e JOIN skills s ON s.employee_id = e.id AND s.skill = ? "
        "WHERE e.employment_type = 'employee' AND e.status = 'active' ORDER BY load, e.id "
        "LIMIT 30",
        (skill,),
    )
    for row in rows:
        if row["name"] in taken:
            continue
        if event_twin._leave_days(row["id"], calendar) & set(range(1, 9)):
            continue
        return _person(row, _skills(row["id"]), calendar)
    raise EventError(f"Nobody else has the '{skill}' skill to cover the work.")


def _prove_recoverable(twin: Twin, preset: Preset) -> Twin:
    """Check the solver finds something to recover, adding a database cover where none exists."""
    for _ in range(3):
        try:
            solver.candidate_plans(twin, preset.id)
            return twin
        except ValueError as exc:
            message = str(exc)
            if message.startswith("no qualified backup for task "):
                task = solver.effective_twin(twin, preset.id).task(message.rsplit(" ", 1)[1])
                cover = _db_cover(task.requiredSkill, {_display(p) for p in twin.people})
                preset = preset.model_copy(
                    update={
                        "description": f"{preset.description} Nobody else on the Northstar team "
                        f"has the '{task.requiredSkill}' skill, so {cover.name} ({cover.role}), "
                        "taken from the company records, is the only cover."
                    }
                )
                twin = twin.model_copy(
                    update={"people": (*twin.people, cover), "presets": (preset,)}
                )
                validate_twin(twin)
                continue
            if "does not disrupt any task" in message:
                break
            raise EventError("The recovery engine could not model this event.") from None
    hint = (
        " It only limits what the contractor can do, so tell me who is out as well."
        if any(twin.person(u.personId).kind == "contractor" for u in preset.event.unavailable)
        else ""
    )
    raise NoImpactError(
        f"{preset.label} does not disturb any scheduled work, so there is nothing to recover.{hint}"
    )


def build_scenario_twin(event: ScenarioEvent) -> Twin:
    """The company model for the event. Raises `EventError` (safe to show) or `NoImpactError`."""
    base = get_twin()
    known = {p.id for p in base.people}
    for absence in event.absences:
        if absence.personId not in known:
            raise EventError("That person is not part of the Northstar scenario.")

    twin = base.model_copy(update={"presets": ()})
    demand: DemandEvent | None = None
    if event.request is not None:
        demand, new_customer = _demand(twin, event.request)
        if new_customer is not None:
            twin = twin.model_copy(update={"customers": (*twin.customers, new_customer)})

    unavailable = tuple(
        Unavailability(personId=a.personId, startDay=a.startDay, endDay=a.endDay)
        for a in event.absences
    )
    parts = [_describe(twin, a) for a in event.absences]
    payload: dict[str, Any] = {"absences": parts}
    if event.request is not None and demand is not None:
        label = f"New client work: {event.request.title}"
        description = (
            f"{event.request.accountName.strip()} asks for '{event.request.title}': "
            f"{event.request.days} working days of {event.request.skill} work, due day "
            f"{event.request.dueDay}, worth {event.request.amount} USD. Can Northstar say yes "
            "without breaking its other commitments?"
        )
        payload.update(
            {
                "account": event.request.accountName.strip(),
                "request": event.request.title,
                "estimateDays": event.request.days,
                "dueDay": event.request.dueDay,
                "quotedValue": event.request.amount,
            }
        )
        source = PresetSource(system="crm", eventType="client.request", payload=payload)
        if parts:
            label += f" ({'; '.join(parts)})"
            description += f" At the same time: {'; '.join(parts)}."
    else:
        label = "; ".join(parts)
        description = f"{'; '.join(parts)}. Their scheduled work is at risk."
        source = PresetSource(system="hris", eventType="leave.reported", payload=payload)

    preset = Preset(
        id=SCENARIO_PRESET_ID,
        label=label,
        description=description,
        event=DisruptionEvent(unavailable=unavailable, demand=demand),
        source=source,
    )
    twin = twin.model_copy(update={"presets": (preset,)})
    validate_twin(twin)
    return _prove_recoverable(twin, preset)


def parse(raw: dict[str, Any]) -> ScenarioEvent:
    """Validate a raw event dict; the message is safe to show."""
    try:
        return ScenarioEvent.model_validate(raw)
    except ValidationError:
        raise EventError("I could not read the details of that event.") from None


__all__ = [
    "SCENARIO_PRESET_ID",
    "ScenarioAbsence",
    "ScenarioEvent",
    "ScenarioRequest",
    "build_scenario_twin",
    "match_customer",
    "match_person",
    "parse",
    "roster",
    "seed_skills",
]
