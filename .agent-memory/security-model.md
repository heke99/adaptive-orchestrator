# Security model

Core controls are RLS, composite tenant keys, short command validity, plan
version checks, double Safety Gate evaluation, immutable audit, idempotency,
sequence checks, freshness, explicit overrides and shadow-only adapter/database
guards. Production additionally requires mTLS, managed secrets, per-site ACLs,
rate limits, MFA and signed edge updates.
