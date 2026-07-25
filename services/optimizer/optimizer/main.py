from fastapi import FastAPI
from fastapi.responses import PlainTextResponse

from optimizer import __version__
from optimizer.models import OptimizerInput, OptimizerOutput
from optimizer.solver import optimize

app = FastAPI(
    title="Adaptive Orchestrator Optimizer",
    version=__version__,
    description="Explainable OR-Tools CP-SAT fleet and charging optimizer.",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "optimizer"}


@app.get("/ready")
def ready() -> dict[str, str]:
    return {"status": "ready", "solver": "OR-Tools CP-SAT"}


@app.get("/metrics", response_class=PlainTextResponse)
def metrics() -> str:
    return (
        "# HELP adaptive_optimizer_up Whether the optimizer process is up.\n"
        "# TYPE adaptive_optimizer_up gauge\n"
        "adaptive_optimizer_up 1\n"
    )


@app.post("/v1/optimize", response_model=OptimizerOutput)
def run_optimizer(data: OptimizerInput) -> OptimizerOutput:
    return optimize(data)
