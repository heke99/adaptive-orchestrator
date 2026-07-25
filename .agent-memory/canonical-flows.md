# Canonical flows

Telemetry: MQTT → schema/topic/sequence/idempotency/freshness validation →
append-only telemetry/current state → NATS event → incident when stale.

Planning: trigger → immutable snapshot/hash → forecast/CP-SAT → versioned plan
and explanation → operator approve/reject → atomic shadow publication.

Command: plan action → central Safety Gate → authorization → edge queue → local
Safety Gate → shadow adapter result → audit.

ROI: actual vs shadow vs contracted baseline with tariff version, assumptions
and confidence.
