from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

ScenarioName = Literal[
    "normal-operation",
    "production-peak",
    "grid-limit",
    "charger-failure",
    "vehicle-failure",
    "high-electricity-price",
    "low-solar-output",
    "stale-telemetry",
    "network-outage",
    "infeasible-plan",
]


class SimulationRequest(BaseModel):
    seed: int = 42
    scenario: ScenarioName = "normal-operation"
    task_count: int = Field(default=120, ge=100, le=300)
    now: datetime = datetime.fromisoformat("2026-07-25T12:00:00+00:00")
    tenant_id: UUID = UUID("00000000-0000-4000-8000-000000000001")
    site_id: UUID = UUID("00000000-0000-4000-8000-000000000101")


class SimulationOutput(BaseModel):
    scenario: ScenarioName
    seed: int
    version: str
    deterministic_key: str
    optimizer_input: dict[str, object]
    faults: list[dict[str, object]]
    network_online: bool
