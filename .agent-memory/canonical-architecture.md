# Canonical architecture

- Next.js portal/admin: presentation and BFF.
- Fastify control API: `/api/v1`, advisory workflow and orchestration.
- Python FastAPI: CP-SAT optimizer and deterministic simulator.
- Telemetry ingestor: MQTT validation to PostgreSQL/current state/NATS.
- Supabase: sole system of record, Auth and RLS.
- Edge runtime: current local state, Safety Gate and shadow adapters.
- Prometheus/Grafana: internal operations only.

Do not split plan, audit, explanation or ROI into empty processes. Extract them
only when they gain a distinct deployment requirement.
