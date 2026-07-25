from fastapi import FastAPI

from simulator import __version__
from simulator.models import ScenarioName, SimulationOutput, SimulationRequest
from simulator.scenarios import generate

app = FastAPI(
    title="Adaptive Orchestrator Simulator",
    version=__version__,
    description="Deterministic fleet, task, energy and fault simulator.",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "simulator"}


@app.get("/ready")
def ready() -> dict[str, str]:
    return {"status": "ready", "mode": "deterministic"}


@app.post("/v1/scenarios/run", response_model=SimulationOutput)
def run_scenario(request: SimulationRequest) -> SimulationOutput:
    return generate(request)


@app.post("/v1/scenarios/{scenario}", response_model=SimulationOutput)
def run_named_scenario(scenario: ScenarioName, seed: int = 42) -> SimulationOutput:
    return generate(SimulationRequest(scenario=scenario, seed=seed))
