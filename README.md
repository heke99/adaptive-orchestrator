# Adaptive Energy and Fleet Orchestrator

Vendor-neutral planning, energy optimization and safety orchestration for
electrified industrial fleets. The MVP runs in **shadow mode**: it produces
versioned, explainable plans and validates commands, but never presents a
simulated command as physically executed.

## What runs

- Next.js 16 operations portal with overview, fleet, charging, task, energy,
  planning, ROI and administration views.
- Fastify control API under `/api/v1` with OpenAPI, tenant guards and the full
  shadow-mode workflow.
- Python FastAPI optimizer using OR-Tools CP-SAT, deterministic simulator and
  forecast library.
- MQTT telemetry ingestion pipeline with JSON validation, sequence checks,
  deduplication, stale detection and NATS event publication.
- Supabase PostgreSQL migrations, RLS, immutable audit, seed data and pgTAP
  assertions.
- Safety Gate, command state machine, adapter contracts/mocks and reproducible
  ROI calculations.

## Prerequisites

- Node.js 22 or newer
- pnpm 11.7 (`corepack enable`)
- Python 3.12 and `uv`
- Docker for Mosquitto, NATS, Prometheus and Grafana
- Supabase CLI for the local database

## Start locally

```bash
cp .env.example .env
pnpm install
uv sync --project services/optimizer
pnpm supabase:start
pnpm dev:infra
pnpm dev
```

Open the portal at <http://localhost:3000>, API documentation at
<http://localhost:8000/docs>, optimizer at <http://localhost:8100/docs> and
simulator at <http://localhost:8200/docs>.

## Verify

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:optimizer
pnpm build
pnpm test:db
```

Docker- and Supabase-dependent commands require their respective runtimes.
The deterministic demo works without real OEM credentials or physical assets.

## Architecture and safety

The cloud control plane plans and reports. Physical integration belongs at the
site edge. The command chain is always:

`plan → validator → policy engine → authorization → edge queue → local Safety Gate → adapter`.

See [system architecture](docs/architecture/system-overview.md),
[local development](docs/deployment/local-development.md), and
[Safety Gate](docs/safety/safety-gate.md).
