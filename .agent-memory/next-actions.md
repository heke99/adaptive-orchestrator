# Next actions

## NEXT-0001: Execute infrastructure and database verification

Priority: P0 before pilot  
Status: BLOCKED  
Affected modules: `docker-compose.yml`, `supabase/`, telemetry runtime  
Dependencies: Docker daemon and Supabase CLI  
Implementation steps: start Supabase, reset schema, run pgTAP, start Compose,
publish simulator telemetry and inspect PostgreSQL/NATS/portal output.  
Acceptance criteria: migrations/seed succeed, pgTAP passes, all health checks
are green, one event traverses MQTT→ingestor→PostgreSQL→NATS.  
Verification commands: `pnpm supabase:reset && pnpm test:db && pnpm docker:up`  
Fallback when unavailable: keep `NOT RUN`; do not weaken schema or tests.

## NEXT-0002: Implement first real pilot adapter

Priority: P1  
Status: BLOCKED  
Affected modules: `adapters/integration-adapters`, `edge/runtime`  
Dependencies: selected vendor, approved protocol material, credentials and test
equipment  
Acceptance criteria: production provider passes existing contract tests and
hardware-in-the-loop shadow validation.
