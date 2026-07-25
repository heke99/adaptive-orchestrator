from simulator.models import SimulationRequest
from simulator.scenarios import generate


def test_same_seed_scenario_and_version_is_deterministic() -> None:
    first = generate(SimulationRequest(seed=73, scenario="charger-failure"))
    second = generate(SimulationRequest(seed=73, scenario="charger-failure"))
    assert first.deterministic_key == second.deterministic_key
    assert first.optimizer_input == second.optimizer_input


def test_demo_contains_required_pilot_scale() -> None:
    result = generate(SimulationRequest())
    assert len(result.optimizer_input["vehicles"]) == 20
    assert len(result.optimizer_input["chargers"]) == 10
    assert len(result.optimizer_input["tasks"]) == 120
    assert {task["productionLine"] for task in result.optimizer_input["tasks"]} == {
        "Line A",
        "Line B",
    }


def test_fault_and_outage_scenarios_change_relevant_state() -> None:
    charger_failure = generate(SimulationRequest(scenario="charger-failure"))
    outage = generate(SimulationRequest(scenario="network-outage"))
    assert len(charger_failure.faults) == 2
    assert outage.network_online is False
