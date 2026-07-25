# Database and migrations

Canonical history contains one migration:

`supabase/migrations/20260725000100_canonical_shadow_mvp.sql`

It creates enums, domain tables, composite tenant foreign keys, constraints,
indexes, updated-at triggers, membership helpers, tenant/site RLS, immutable
audit, atomic plan publication and optimistic command transitions.

Seed creates the deterministic tenant/site, policies, 20 AGVs, 10 chargers and
120 tasks. pgTAP checks schema/RLS and outsider isolation.
