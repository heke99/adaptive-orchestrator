# Canonical model

All business rows carry UUID identity, tenant, timestamps and actor metadata.
Site-bound rows also carry `site_id`. The migration implements tenant/site
membership, sites, policies, vehicles, batteries, chargers, tasks, energy,
telemetry, optimization, commands, connectors, incidents, baselines, savings
and immutable audit.

Canonical units:

| Quantity               | Storage                      |
| ---------------------- | ---------------------------- |
| Power                  | kW                           |
| Energy                 | kWh                          |
| State of charge/health | decimal 0–1                  |
| Temperature            | °C                           |
| Time                   | UTC ISO 8601 / `timestamptz` |
| Site timezone          | IANA identifier              |
| Money                  | integer minor units          |

Internal IDs are UUIDs. External IDs are scoped to a site and source system.
Telemetry is append-only; `current_asset_states` is a projection. Optimizer
inputs are immutable snapshots identified by SHA-256. Only one plan per site
may be published, and plan/command state changes are constrained.
