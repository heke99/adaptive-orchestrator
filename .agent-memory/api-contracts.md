# API and contracts

Fastify owns the canonical API and generates OpenAPI. JSON Schema files under
`packages/contracts/schemas` define event, telemetry, command and optimizer
wire shapes. Zod and Pydantic models implement generated-equivalent runtime
validation. The web route under `app/api/control` is a BFF only.
