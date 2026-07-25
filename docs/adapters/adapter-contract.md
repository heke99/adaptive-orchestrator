# Adapter contract

Every adapter implements connect, health, telemetry mapping, shadow dispatch
and disconnect. Configuration includes tenant, site, protocol kind, endpoint,
mapping version, stale threshold and an external credential reference.

Contract requirements:

- no guessed register addresses, node IDs or proprietary fields;
- source identity, timestamps, quality and sequence are preserved;
- canonical SoC/SoH use decimal 0–1;
- reconnect and stale state are explicit;
- tenant/site mapping is mandatory;
- physical writes are blocked in the MVP;
- mocks pass the same contract tests as future production providers.

The shared SDK currently supplies deterministic mocks for all declared
protocols. Customer/OEM material is the only remaining requirement for real
providers.
