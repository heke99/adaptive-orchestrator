from __future__ import annotations

import hashlib
import json
import math
import random
from datetime import timedelta
from uuid import UUID

from simulator import __version__
from simulator.models import SimulationOutput, SimulationRequest


def identifier(value: int) -> str:
    return str(UUID(f"00000000-0000-4000-8000-{value:012d}"))


def generate(request: SimulationRequest) -> SimulationOutput:
    rng = random.Random(request.seed)
    faults: list[dict[str, object]] = []
    production_multiplier = 1.6 if request.scenario == "production-peak" else 1
    grid_limit = 300 if request.scenario in {"grid-limit", "infeasible-plan"} else 450
    network_online = request.scenario != "network-outage"
    slots = 96

    vehicles: list[dict[str, object]] = []
    for index in range(20):
        faulted = request.scenario == "vehicle-failure" and index in {2, 11}
        if faulted:
            faults.append({"kind": "vehicle", "asset_id": identifier(201 + index), "code": "drive"})
        vehicles.append(
            {
                "id": identifier(201 + index),
                "externalId": f"AGV-{index + 1:02d}",
                "soc": round(0.25 + rng.random() * 0.65, 4),
                "soh": round(0.9 + rng.random() * 0.09, 4),
                "status": "faulted" if faulted else "available",
                "controllable": not faulted,
                "capabilities": ["pallet", "heavy"] if index % 4 == 0 else ["pallet"],
                "maxChargingPowerKw": 22,
                "batteryCapacityKwh": 40,
                "minimumSoc": 0.15,
                "temperatureC": round(23 + rng.random() * 10, 1),
            }
        )

    chargers: list[dict[str, object]] = []
    for index in range(10):
        faulted = request.scenario == "charger-failure" and index in {1, 7}
        if faulted:
            faults.append(
                {"kind": "charger", "asset_id": identifier(301 + index), "code": "contactor"}
            )
        chargers.append(
            {
                "id": identifier(301 + index),
                "externalId": f"CH-{index + 1:02d}",
                "status": "faulted" if faulted else "available",
                "maxPowerKw": 22,
            }
        )

    tasks: list[dict[str, object]] = []
    for index in range(request.task_count):
        critical = index < 10 or (request.scenario == "production-peak" and index < 30)
        tasks.append(
            {
                "id": identifier(1001 + index),
                "externalId": f"WO-{index + 1:04d}",
                "priority": 5 if critical else 3 + index % 2,
                "deadline": (
                    request.now
                    + timedelta(minutes=25 + int(index * 4 / production_multiplier))
                ).isoformat(),
                "durationMinutes": 10 + (index % 4) * 5,
                "estimatedEnergyKwh": round(0.6 + rng.random() * 1.4, 3),
                "requiredCapabilities": (
                    ["hazmat"] if request.scenario == "infeasible-plan" and index == 0
                    else ["pallet", "heavy"]
                    if index % 11 == 0
                    else ["pallet"]
                ),
                "status": "queued",
                "productionLine": "Line A" if index % 2 == 0 else "Line B",
            }
        )

    base_load = [
        round(235 + 50 * math.sin(slot / 12) + rng.random() * 8, 2)
        for slot in range(slots)
    ]
    if request.scenario == "grid-limit":
        base_load = [min(grid_limit - 5, value + 35) for value in base_load]
    prices = [
        round(
            (2.2 if request.scenario == "high-electricity-price" and 24 <= slot < 60 else 0.7)
            + 0.25 * math.sin(slot / 8)
            + rng.random() * 0.08,
            4,
        )
        for slot in range(slots)
    ]
    optimizer_input: dict[str, object] = {
        "tenant_id": str(request.tenant_id),
        "site_id": str(request.site_id),
        "now": request.now.isoformat(),
        "horizon_minutes": 480,
        "slot_minutes": 5,
        "grid_limit_kw": grid_limit,
        "base_load_kw": base_load,
        "vehicles": vehicles,
        "chargers": chargers,
        "tasks": tasks,
        "energy_prices": prices,
        "solar_forecast_kw": (
            [0.0] * slots
            if request.scenario == "low-solar-output"
            else [round(max(0, 60 * math.sin((slot - 18) / 45)), 2) for slot in range(slots)]
        ),
        "telemetry_age_seconds": 300 if request.scenario == "stale-telemetry" else 2,
    }
    serialized = json.dumps(
        {
            "scenario": request.scenario,
            "seed": request.seed,
            "version": __version__,
            "input": optimizer_input,
            "faults": faults,
            "network_online": network_online,
        },
        sort_keys=True,
        separators=(",", ":"),
    )
    return SimulationOutput(
        scenario=request.scenario,
        seed=request.seed,
        version=__version__,
        deterministic_key=hashlib.sha256(serialized.encode()).hexdigest(),
        optimizer_input=optimizer_input,
        faults=faults,
        network_online=network_online,
    )
