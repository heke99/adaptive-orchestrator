# Telemetry ingestor

MQTT 5 worker and health service. The pipeline validates the canonical JSON
contract, cross-checks topic tenant/site/asset identifiers, rejects duplicate or
out-of-order data, persists telemetry/current state, detects staleness and emits
canonical NATS events. The repository interface is the seam for production
Supabase persistence; tests use the deterministic in-memory implementation.
