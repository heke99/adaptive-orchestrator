# Data flow

1. A device or simulator publishes a tenant/site-scoped MQTT 5 message.
2. The telemetry ingestor validates schema, topic identity, sequence,
   idempotency and freshness.
3. Valid telemetry is persisted, current state is updated and a canonical NATS
   event is emitted. Invalid telemetry never becomes trusted state.
4. An optimization trigger freezes a versioned input snapshot.
5. CP-SAT returns a generated, review-required or infeasible result.
6. The plan service persists actions, risks, explanations, input hash and
   versions.
7. Operator approval may publish a shadow plan.
8. Every derived command is validated centrally and again at the edge.
9. ROI compares actual, shadow and baseline outcomes with versioned tariff and
   evidence quality.

Correlation, causation and source event identifiers follow the canonical event
envelope. UTC is used on the wire; each site retains an IANA timezone.
