# Pilot deployment

Pilot entry gates:

1. Map one tenant and site; import approved asset inventory.
2. Install an outbound-only edge with mTLS, local persistence and clock sync.
3. Validate read-only telemetry against physical measurements.
4. Run deterministic scenarios and network-loss recovery.
5. Sign site safety, energy, tariff and baseline versions.
6. Operate advisory mode before enabling shadow command dispatch.
7. Compare shadow plans against operator decisions for an agreed period.
8. Validate ROI assumptions with operations and finance.
9. Complete OEM contract tests; no physical writes in the MVP.

Rollback is disabling the connector or activating a manual override. Existing
fleet, energy and safety systems remain authoritative.
