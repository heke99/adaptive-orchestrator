import argparse
import json

from simulator.models import SimulationRequest
from simulator.scenarios import generate


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scenario", default="normal-operation")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--tasks", type=int, default=120)
    arguments = parser.parse_args()
    output = generate(
        SimulationRequest(
            scenario=arguments.scenario,
            seed=arguments.seed,
            task_count=arguments.tasks,
        )
    )
    vehicles = output.optimizer_input.get("vehicles")
    chargers = output.optimizer_input.get("chargers")
    tasks = output.optimizer_input.get("tasks")
    if not isinstance(vehicles, list) or not isinstance(chargers, list) or not isinstance(tasks, list):
        raise TypeError("simulator output does not contain canonical asset lists")
    print(
        json.dumps(
            {
                "scenario": output.scenario,
                "seed": output.seed,
                "deterministic_key": output.deterministic_key,
                "vehicles": len(vehicles),
                "chargers": len(chargers),
                "tasks": len(tasks),
                "faults": output.faults,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
