# Decisions

## ADR-001: Shadow mode is structurally enforced

Accepted. TypeScript policy, edge adapter and SQL reject physical-mode command
claims.

## ADR-002: One business API

Accepted. Fastify owns `/api/v1`; Next.js is BFF only.

## ADR-003: PostgreSQL twin repository for MVP

Accepted. `current_asset_states` is the MVP twin projection. Eclipse Ditto is a
later repository adapter, not a parallel source of truth.

## ADR-004: Deterministic pilot optimizer

Accepted. CP-SAT uses a fixed seed and one worker. Candidate windows remain
five-minute aligned while bounding the 100–300 task search space.

## ADR-005: Modular control plane before microservice extraction

Accepted. Plan, explanation, audit and ROI remain real modules in the control
API/packages rather than empty deployables.
