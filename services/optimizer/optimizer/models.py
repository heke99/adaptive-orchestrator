from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ContractModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")


class VehicleInput(ContractModel):
    id: UUID
    soc: Annotated[float, Field(ge=0, le=1)]
    soh: Annotated[float, Field(ge=0, le=1)] = 1
    status: Literal["available", "busy", "charging", "faulted", "offline"]
    controllable: bool = True
    capabilities: list[str] = Field(default_factory=list)
    max_charging_power_kw: Annotated[float, Field(gt=0)] = Field(
        default=22, alias="maxChargingPowerKw"
    )
    battery_capacity_kwh: Annotated[float, Field(gt=0)] = Field(
        default=40, alias="batteryCapacityKwh"
    )
    minimum_soc: Annotated[float, Field(ge=0, le=1)] = Field(default=0.15, alias="minimumSoc")
    temperature_c: float = Field(default=25, alias="temperatureC")


class ChargerInput(ContractModel):
    id: UUID
    status: Literal["available", "charging", "faulted", "offline"]
    max_power_kw: Annotated[float, Field(gt=0)] = Field(alias="maxPowerKw")


class TaskInput(ContractModel):
    id: UUID
    priority: Annotated[int, Field(ge=1, le=5)]
    deadline: datetime
    duration_minutes: Annotated[int, Field(gt=0)] = Field(alias="durationMinutes")
    estimated_energy_kwh: Annotated[float, Field(ge=0)] = Field(alias="estimatedEnergyKwh")
    required_capabilities: list[str] = Field(default_factory=list, alias="requiredCapabilities")
    status: str = "queued"


class OptimizerInput(ContractModel):
    tenant_id: UUID
    site_id: UUID
    now: datetime
    horizon_minutes: Annotated[int, Field(ge=60, le=1440)]
    slot_minutes: Literal[5, 10, 15, 30, 60] = 5
    grid_limit_kw: Annotated[float, Field(gt=0)]
    base_load_kw: list[Annotated[float, Field(ge=0)]]
    vehicles: list[VehicleInput]
    chargers: list[ChargerInput]
    tasks: list[TaskInput]
    energy_prices: list[Annotated[float, Field(ge=0)]]

    @model_validator(mode="after")
    def series_cover_horizon(self) -> OptimizerInput:
        slots = self.horizon_minutes // self.slot_minutes
        if len(self.base_load_kw) < slots:
            raise ValueError("base_load_kw must cover the planning horizon")
        if len(self.energy_prices) < slots:
            raise ValueError("energy_prices must cover the planning horizon")
        return self


class PlanAction(BaseModel):
    sequence: int
    action_type: Literal["assign_task", "charge", "defer_charge", "hold", "manual_review"]
    asset_id: UUID | None
    task_id: UUID | None
    charger_id: UUID | None
    starts_at: datetime
    ends_at: datetime
    power_kw: float | None
    reason_code: str
    explanation: str
    confidence: Annotated[float, Field(ge=0, le=1)]


class OptimizerOutput(BaseModel):
    status: Literal["generated", "review_required", "infeasible"]
    plan_id: UUID = Field(default_factory=uuid4)
    optimizer_version: str
    solver_version: str
    objective_value: float | None
    actions: list[PlanAction] = Field(default_factory=list)
    violated_requirements: list[str] = Field(default_factory=list)
    critical_tasks_at_risk: list[UUID] = Field(default_factory=list)
    minimum_required_extra_power_kw: float = 0
    minimum_required_extra_chargers: int = 0
    minimum_required_extra_vehicles: int = 0
    recommended_operator_actions: list[str] = Field(default_factory=list)
