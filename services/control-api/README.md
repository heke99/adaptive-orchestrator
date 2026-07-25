# Control API

Fastify is the only canonical business API. It owns `/api/v1`, tenant guards,
OpenAPI, plan approval, shadow command authorization, audit and ROI queries.
The default repository is an in-memory deterministic pilot store so the API can
be demonstrated without credentials. Production wiring replaces the repository
with Supabase PostgreSQL; domain behavior and route contracts stay unchanged.

Health: `GET /health`  
Readiness: `GET /ready`  
OpenAPI UI: `GET /docs`
