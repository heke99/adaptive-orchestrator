# System overview

Adaptive Orchestrator is a vendor-neutral planning layer above WMS, MES, ERP,
fleet managers, chargers and site energy systems. It does not replace robot
navigation, safety PLCs, emergency stops or certified electrical protection.

```mermaid
flowchart TB
  A["WMS · MES · ERP"] --> E["Site edge"]
  B["Fleet · chargers · meters"] --> E
  E --> C["Control plane"]
  C --> O["Optimizer + forecast"]
  C --> D["Supabase + NATS"]
  C --> U["Operations portal"]
  O --> C
  C --> S["Shadow command"]
  S --> E
```

The cloud produces versioned plans, explanations and ROI evidence. The edge
owns device communication, fresh local state, store-and-forward, manual
override and the final Safety Gate.

Canonical ownership:

| Concern                   | Owner                                       |
| ------------------------- | ------------------------------------------- |
| Authentication            | Supabase Auth                               |
| Tenant/site authorization | PostgreSQL RLS                              |
| Business endpoints        | Fastify control API                         |
| Canonical contracts       | JSON Schema in `packages/contracts/schemas` |
| Optimization              | Python OR-Tools service                     |
| Physical authorization    | Edge Safety Gate                            |
| System of record          | Supabase PostgreSQL                         |
| Operations UI             | Next.js portal                              |
