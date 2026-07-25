from datetime import UTC, datetime, timedelta
from uuid import UUID

from optimizer.models import (
    ChargerInput,
    OptimizerInput,
    TaskInput,
    VehicleInput,
)
from optimizer.solver import optimize


def identifier(value: int) -> UUID:
    return UUID(f"00000000-0000-4000-8000-{value:012d}")


def input_data(*, grid_limit_kw: float = 100, required: list[str] | None = None) -> OptimizerInput:
    now = datetime(2026, 7, 25, 12, tzinfo=UTC)
    return OptimizerInput(
        tenant_id=identifier(1),
        site_id=identifier(101),
        now=now,
        horizon_minutes=120,
        slot_minutes=5,
        grid_limit_kw=grid_limit_kw,
        base_load_kw=[60] * 24,
        energy_prices=[2] * 12 + [0.5] * 12,
        vehicles=[
            VehicleInput(
                id=identifier(201),
                soc=0.22,
                status="available",
                capabilities=["pallet"],
                maxChargingPowerKw=20,
                batteryCapacityKwh=40,
            ),
            VehicleInput(
                id=identifier(202),
                soc=0.8,
                status="available",
                capabilities=["pallet", "heavy"],
                maxChargingPowerKw=20,
                batteryCapacityKwh=40,
            ),
        ],
        chargers=[
            ChargerInput(id=identifier(301), status="available", maxPowerKw=20),
        ],
        tasks=[
            TaskInput(
                id=identifier(1001),
                priority=5,
                deadline=now + timedelta(minutes=40),
                durationMinutes=15,
                estimatedEnergyKwh=2,
                requiredCapabilities=required or ["pallet"],
            )
        ],
    )


def test_optimizer_assigns_critical_task_and_respects_grid_limit() -> None:
    data = input_data()
    result = optimize(data, max_seconds=2)
    assert result.status in {"generated", "review_required"}
    assert any(action.action_type == "assign_task" for action in result.actions)
    for action in result.actions:
        if action.action_type == "charge":
            assert action.power_kw is not None
            assert action.power_kw + max(data.base_load_kw) <= data.grid_limit_kw


def test_optimizer_is_deterministic_for_same_input() -> None:
    first = optimize(input_data(), max_seconds=2)
    second = optimize(input_data(), max_seconds=2)
    comparable_first = [
        (item.action_type, item.asset_id, item.task_id, item.charger_id, item.starts_at)
        for item in first.actions
    ]
    comparable_second = [
        (item.action_type, item.asset_id, item.task_id, item.charger_id, item.starts_at)
        for item in second.actions
    ]
    assert comparable_first == comparable_second


def test_optimizer_returns_diagnostic_for_missing_capability() -> None:
    result = optimize(input_data(required=["hazmat"]), max_seconds=1)
    assert result.status == "infeasible"
    assert "capability_unavailable" in result.violated_requirements[0]
    assert result.minimum_required_extra_vehicles == 1
