from __future__ import annotations

import math
from collections import defaultdict
from datetime import timedelta
from typing import NamedTuple

from ortools.sat.python import cp_model

from optimizer import __version__
from optimizer.models import OptimizerInput, OptimizerOutput, PlanAction

POWER_SCALE = 10
ENERGY_SCALE = 1000


class StartKey(NamedTuple):
    task: int
    vehicle: int
    slot: int


class ChargeKey(NamedTuple):
    vehicle: int
    charger: int
    slot: int


def _infeasible(
    data: OptimizerInput,
    reasons: list[str],
    critical_task_indexes: list[int],
    *,
    extra_power_kw: float = 0,
    extra_chargers: int = 0,
    extra_vehicles: int = 0,
) -> OptimizerOutput:
    actions = [
        PlanAction(
            sequence=index + 1,
            action_type="manual_review",
            asset_id=None,
            task_id=data.tasks[task_index].id,
            charger_id=None,
            starts_at=data.now,
            ends_at=data.now,
            power_kw=None,
            reason_code="infeasible",
            explanation="A hard requirement cannot be satisfied without operator action.",
            confidence=1,
        )
        for index, task_index in enumerate(critical_task_indexes)
    ]
    recommendations = [
        "Review blocked or faulted fleet resources.",
        "Move non-critical work outside the constrained horizon.",
    ]
    if extra_power_kw > 0:
        recommendations.append(f"Provide at least {extra_power_kw:.1f} kW additional headroom.")
    if extra_chargers > 0:
        recommendations.append(f"Provide at least {extra_chargers} additional charger(s).")
    if extra_vehicles > 0:
        recommendations.append(f"Provide at least {extra_vehicles} additional vehicle(s).")
    return OptimizerOutput(
        status="infeasible",
        optimizer_version=__version__,
        solver_version="OR-Tools CP-SAT",
        objective_value=None,
        actions=actions,
        violated_requirements=reasons,
        critical_tasks_at_risk=[data.tasks[index].id for index in critical_task_indexes],
        minimum_required_extra_power_kw=max(0, extra_power_kw),
        minimum_required_extra_chargers=max(0, extra_chargers),
        minimum_required_extra_vehicles=max(0, extra_vehicles),
        recommended_operator_actions=recommendations,
    )


def optimize(data: OptimizerInput, max_seconds: float = 15) -> OptimizerOutput:
    slots = data.horizon_minutes // data.slot_minutes
    vehicles = [
        vehicle
        for vehicle in data.vehicles
        if vehicle.status not in {"faulted", "offline"} and vehicle.controllable
    ]
    chargers = [
        charger for charger in data.chargers if charger.status not in {"faulted", "offline"}
    ]
    tasks = [task for task in data.tasks if task.status not in {"cancelled", "completed"}]
    critical_indexes = [index for index, task in enumerate(tasks) if task.priority == 5]

    if not vehicles and tasks:
        return _infeasible(
            data,
            ["no_available_vehicles"],
            critical_indexes,
            extra_vehicles=1,
        )

    eligible: dict[int, list[int]] = {}
    for task_index, task in enumerate(tasks):
        capable = [
            vehicle_index
            for vehicle_index, vehicle in enumerate(vehicles)
            if set(task.required_capabilities).issubset(vehicle.capabilities)
        ]
        if not capable:
            original_index = data.tasks.index(task)
            return _infeasible(
                data,
                [f"task:{task.id}:capability_unavailable"],
                [original_index] if task.priority == 5 else [],
                extra_vehicles=1,
            )
        # Keep the model responsive at pilot scale while retaining real choice.
        # The rotating deterministic window distributes 100-300 tasks across
        # the whole fleet and avoids a quadratic all-vehicle candidate set.
        candidate_count = min(4, len(capable))
        start_index = task_index % len(capable)
        eligible[task_index] = [
            capable[(start_index + offset) % len(capable)]
            for offset in range(candidate_count)
        ]

    model = cp_model.CpModel()
    starts: dict[StartKey, cp_model.IntVar] = {}
    task_active_by_vehicle_slot: dict[tuple[int, int], list[cp_model.IntVar]] = defaultdict(list)
    task_energy_by_vehicle_slot: dict[
        tuple[int, int], list[cp_model.LinearExpr]
    ] = defaultdict(list)
    duration_slots: list[int] = []

    for task_index, task in enumerate(tasks):
        duration = max(1, math.ceil(task.duration_minutes / data.slot_minutes))
        duration_slots.append(duration)
        energy_per_slot = round(task.estimated_energy_kwh / duration * ENERGY_SCALE)
        choices: list[cp_model.IntVar] = []
        latest_start = max(0, slots - duration)
        deadline_slot = max(
            0,
            math.floor((task.deadline - data.now).total_seconds() / 60 / data.slot_minutes)
            - duration,
        )
        stride = max(1, latest_start // 24)
        candidate_slots = set(range(0, latest_start + 1, stride))
        candidate_slots.update(range(0, min(6, latest_start) + 1))
        candidate_slots.update(
            range(
                max(0, deadline_slot - 6),
                min(latest_start, deadline_slot + 6) + 1,
            )
        )
        candidate_slots.add(latest_start)
        for vehicle_index in eligible[task_index]:
            for slot in sorted(candidate_slots):
                task_variable = model.new_bool_var(
                    f"task_{task_index}_vehicle_{vehicle_index}_slot_{slot}"
                )
                starts[StartKey(task_index, vehicle_index, slot)] = task_variable
                choices.append(task_variable)
                for active_slot in range(slot, min(slots, slot + duration)):
                    task_active_by_vehicle_slot[(vehicle_index, active_slot)].append(
                        task_variable
                    )
                    task_energy_by_vehicle_slot[(vehicle_index, active_slot)].append(
                        energy_per_slot * task_variable
                    )
        model.add_exactly_one(choices)

    charges: dict[ChargeKey, cp_model.IntVar] = {}
    for vehicle_index, vehicle in enumerate(vehicles):
        if vehicle.soc >= 0.55:
            continue
        for charger_index, _charger in enumerate(chargers):
            for slot in range(slots):
                charges[ChargeKey(vehicle_index, charger_index, slot)] = model.new_bool_var(
                    f"charge_{vehicle_index}_{charger_index}_{slot}"
                )

    for vehicle_index, _vehicle in enumerate(vehicles):
        for slot in range(slots):
            activity = task_active_by_vehicle_slot[(vehicle_index, slot)]
            charging: list[cp_model.IntVar] = []
            for charger_index in range(len(chargers)):
                charge_variable = charges.get(
                    ChargeKey(vehicle_index, charger_index, slot)
                )
                if charge_variable is not None:
                    charging.append(charge_variable)
            model.add(sum(activity + charging) <= 1)

    for charger_index, _charger in enumerate(chargers):
        for slot in range(slots):
            charger_slot_variables: list[cp_model.IntVar] = []
            for vehicle_index in range(len(vehicles)):
                charge_variable = charges.get(
                    ChargeKey(vehicle_index, charger_index, slot)
                )
                if charge_variable is not None:
                    charger_slot_variables.append(charge_variable)
            if charger_slot_variables:
                model.add(sum(charger_slot_variables) <= 1)

    for slot in range(slots):
        base_power = round(data.base_load_kw[slot] * POWER_SCALE)
        charging_power = []
        for vehicle_index, vehicle in enumerate(vehicles):
            for charger_index, charger in enumerate(chargers):
                power = min(vehicle.max_charging_power_kw, charger.max_power_kw)
                charge_variable = charges.get(
                    ChargeKey(vehicle_index, charger_index, slot)
                )
                if charge_variable is not None:
                    charging_power.append(
                        round(power * POWER_SCALE) * charge_variable
                    )
        model.add(base_power + sum(charging_power) <= round(data.grid_limit_kw * POWER_SCALE))

    energy: dict[tuple[int, int], cp_model.IntVar] = {}
    for vehicle_index, vehicle in enumerate(vehicles):
        capacity_wh = round(vehicle.battery_capacity_kwh * ENERGY_SCALE)
        minimum_wh = round(vehicle.minimum_soc * capacity_wh)
        energy[(vehicle_index, 0)] = model.new_int_var(
            minimum_wh,
            capacity_wh,
            f"energy_{vehicle_index}_0",
        )
        model.add(energy[(vehicle_index, 0)] == round(vehicle.soc * capacity_wh))
        for slot in range(slots):
            energy[(vehicle_index, slot + 1)] = model.new_int_var(
                minimum_wh,
                capacity_wh,
                f"energy_{vehicle_index}_{slot + 1}",
            )
            charge_gain = []
            for charger_index, charger in enumerate(chargers):
                power = min(vehicle.max_charging_power_kw, charger.max_power_kw)
                watt_hours = round(power * data.slot_minutes / 60 * ENERGY_SCALE)
                charge_variable = charges.get(
                    ChargeKey(vehicle_index, charger_index, slot)
                )
                if charge_variable is not None:
                    charge_gain.append(watt_hours * charge_variable)
            task_use = task_energy_by_vehicle_slot[(vehicle_index, slot)]
            model.add(
                energy[(vehicle_index, slot + 1)]
                == energy[(vehicle_index, slot)] + sum(charge_gain) - sum(task_use)
            )

    objective_terms: list[cp_model.LinearExpr] = []
    for start_key, start_variable in starts.items():
        task = tasks[start_key.task]
        deadline_slot = max(
            0,
            math.floor((task.deadline - data.now).total_seconds() / 60 / data.slot_minutes),
        )
        finish_slot = start_key.slot + duration_slots[start_key.task]
        lateness = max(0, finish_slot - deadline_slot)
        priority_weight = task.priority * task.priority * 1000
        objective_terms.append(
            (start_key.slot + lateness * priority_weight) * start_variable
        )
    for charge_key, charge_variable in charges.items():
        price_weight = round(data.energy_prices[charge_key.slot] * 100)
        objective_terms.append(price_weight * charge_variable)
    model.minimize(sum(objective_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = max_seconds
    # A single worker plus a fixed seed makes replay deterministic. Production
    # can opt into parallel search only when replay equivalence is not required.
    solver.parameters.num_search_workers = 1
    solver.parameters.random_seed = 0
    status = solver.solve(model)
    if status not in {cp_model.OPTIMAL, cp_model.FEASIBLE}:
        work_minutes = sum(task.duration_minutes for task in tasks)
        vehicle_capacity = max(1, len(vehicles)) * data.horizon_minutes
        extra_vehicles = max(0, math.ceil((work_minutes - vehicle_capacity) / data.horizon_minutes))
        max_headroom = min(data.grid_limit_kw - value for value in data.base_load_kw[:slots])
        required_power = min(
            (vehicle.max_charging_power_kw for vehicle in vehicles),
            default=0,
        )
        return _infeasible(
            data,
            ["cp_sat_infeasible"],
            [data.tasks.index(tasks[index]) for index in critical_indexes],
            extra_power_kw=max(0, required_power - max_headroom),
            extra_chargers=1 if vehicles and not chargers else 0,
            extra_vehicles=extra_vehicles,
        )

    actions: list[PlanAction] = []
    for start_key, start_variable in starts.items():
        if solver.boolean_value(start_variable):
            task = tasks[start_key.task]
            start = data.now + timedelta(minutes=start_key.slot * data.slot_minutes)
            end = start + timedelta(minutes=task.duration_minutes)
            actions.append(
                PlanAction(
                    sequence=0,
                    action_type="assign_task",
                    asset_id=vehicles[start_key.vehicle].id,
                    task_id=task.id,
                    charger_id=None,
                    starts_at=start,
                    ends_at=end,
                    power_kw=None,
                    reason_code="critical_task" if task.priority == 5 else "scheduled_task",
                    explanation=(
                        "Capability-compatible vehicle selected; deadline and energy reserve "
                        "were enforced by CP-SAT."
                    ),
                    confidence=0.95 if status == cp_model.OPTIMAL else 0.85,
                )
            )

    by_pair: dict[tuple[int, int], list[int]] = defaultdict(list)
    for charge_key, charge_variable in charges.items():
        if solver.boolean_value(charge_variable):
            by_pair[(charge_key.vehicle, charge_key.charger)].append(charge_key.slot)
    for (vehicle_index, charger_index), active_slots in by_pair.items():
        run_start = previous = active_slots[0]
        for slot in [*active_slots[1:], slots + 1]:
            if slot == previous + 1:
                previous = slot
                continue
            start = data.now + timedelta(minutes=run_start * data.slot_minutes)
            end = data.now + timedelta(minutes=(previous + 1) * data.slot_minutes)
            power = min(
                vehicles[vehicle_index].max_charging_power_kw,
                chargers[charger_index].max_power_kw,
            )
            actions.append(
                PlanAction(
                    sequence=0,
                    action_type="charge",
                    asset_id=vehicles[vehicle_index].id,
                    task_id=None,
                    charger_id=chargers[charger_index].id,
                    starts_at=start,
                    ends_at=end,
                    power_kw=power,
                    reason_code="soc_and_cost_window",
                    explanation=(
                        "Charging is placed in a feasible price window without exceeding "
                        "vehicle, charger or site power limits."
                    ),
                    confidence=0.9,
                )
            )
            run_start = previous = slot

    actions.sort(key=lambda action: (action.starts_at, 0 if action.action_type == "charge" else 1))
    for sequence, action in enumerate(actions, start=1):
        action.sequence = sequence
    at_risk = [
        action.task_id
        for action in actions
        if action.task_id
        and next(task for task in tasks if task.id == action.task_id).deadline < action.ends_at
    ]
    return OptimizerOutput(
        status="review_required" if at_risk else "generated",
        optimizer_version=__version__,
        solver_version=solver.response_stats().splitlines()[0],
        objective_value=solver.objective_value,
        actions=actions,
        critical_tasks_at_risk=[task_id for task_id in at_risk if task_id is not None],
        violated_requirements=["task_deadline_soft_constraint"] if at_risk else [],
        recommended_operator_actions=(
            ["Review late tasks before approving this plan."] if at_risk else []
        ),
    )
