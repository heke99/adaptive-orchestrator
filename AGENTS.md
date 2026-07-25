# Agent operating contract

Read these files before changing the project:

1. `.agent-memory/README.md`
2. `.agent-memory/current-state.md`
3. `.agent-memory/open-blockers.md`
4. the first active item in `.agent-memory/next-actions.md`
5. the relevant canonical domain memory

Code and executed verification are more authoritative than memory. Update
memory whenever behavior, schema, verification or blockers change.

Non-negotiable rules:

- Phases are checkpoints, not stopping points.
- Supabase PostgreSQL is the only system of record and migration history.
- Fastify owns `/api/v1`; Next.js routes are BFF/proxy only.
- JSON Schema is the canonical wire-contract source.
- SoC/SoH are decimals from 0 to 1; power is kW; energy is kWh; time is UTC.
- Tenant/site authorization comes from memberships and RLS, never a client ID
  alone.
- UI and optimizer never command equipment directly.
- Every command is revalidated by the local Safety Gate.
- The MVP is shadow-only and must never claim physical execution.
- Do not guess OEM fields, Modbus registers or OPC UA node IDs.
- Preserve one canonical implementation per concern.
- Do not claim a test passed unless its exact command ran.
- A Docker, credential or OEM blocker does not block unrelated implementation.

Before handoff run the applicable lint, typecheck, test, build, database and
container commands; record exact outcomes in the verification matrix.
