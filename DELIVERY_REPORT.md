# Delivery report — Adaptive Energy and Fleet Orchestrator

Date: 2026-07-25  
Delivery: canonical shadow-mode MVP

## Implemented

- pnpm/uv monorepo and reproducible lockfiles
- Next.js 16 operations portal and separate platform admin
- Fastify `/api/v1` control plane with OpenAPI, health, readiness and metrics
- Supabase migration, deterministic seed, RLS, immutable audit and pgTAP
- canonical JSON Schema, Zod and Pydantic contracts
- deterministic simulator for 20 AGVs, 10 chargers, two lines and 100–300 tasks
- OR-Tools CP-SAT task/vehicle/charger/energy optimizer
- infeasible diagnostics, versioned plans, explanations and risk
- operator approval/rejection/publication and manual override
- cloud and edge Safety Gates with a constrained command state machine
- MQTT telemetry validation, sequence/idempotency/freshness and NATS events
- versioned ROI/baseline/tariff evidence
- RMF, VDA 5050, OpenEMS, Modbus, OPC UA, OCPP, Toyota, WMS and MES mocks
- Mosquitto, NATS, Prometheus, Grafana and Docker Compose configuration
- CI, security/architecture/adapter/deployment/open-source documentation
- durable project memory and continuous-execution Cursor rules

## Database

The single canonical migration creates tenant/site membership, policies,
vehicles, batteries, chargers, tasks, energy, telemetry, optimization, plans,
commands, overrides, connectors, incidents, baselines, savings, idempotency and
audit. Composite foreign keys preserve tenant ownership. RLS is derived from
authenticated membership. Plan publication and command transitions are atomic.

## Verification

| Check                            | Result                                           |
| -------------------------------- | ------------------------------------------------ |
| `pnpm install`                   | VERIFIED                                         |
| `pnpm format:check`              | VERIFIED                                         |
| `pnpm lint`                      | VERIFIED                                         |
| `pnpm typecheck`                 | VERIFIED                                         |
| `pnpm test`                      | VERIFIED — 32 TypeScript + 9 Python tests        |
| `pnpm build`                     | VERIFIED — portal, admin and TypeScript services |
| Ruff                             | VERIFIED                                         |
| mypy strict                      | VERIFIED                                         |
| Full 20/10/120 scenario          | VERIFIED — 120 actions, no critical risk         |
| Supabase migration/pgTAP runtime | NOT RUN — Docker unavailable                     |
| MQTT/NATS container integration  | NOT RUN — Docker unavailable                     |
| Docker image builds              | NOT RUN — Docker executable unavailable          |
| GitHub Actions                   | NOT RUN — no remote workflow run                 |

## Real integrations versus mocks

The simulator, optimizer, API, portal, policy, ROI and in-process integration
are real implementations. OEM/industrial adapters are canonical interfaces and
contract-tested mocks. They are not represented as connected equipment.

Real adapters require Toyota contracts, WMS/MES schemas, Modbus register maps,
OPC UA node/certificate material, selected VDA/RMF/OCPP versions, credentials
and physical/sandbox test equipment. The MVP is structurally shadow-only.

## Resume

In an environment with Docker and Supabase CLI:

```bash
pnpm supabase:reset
pnpm test:db
pnpm docker:up
```

Then publish one simulator telemetry event and verify its complete
MQTT→ingestor→PostgreSQL→NATS path before any pilot use.
