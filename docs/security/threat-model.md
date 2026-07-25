# Threat model

Primary assets are tenant data, site operational state, plan integrity,
commands, credentials, audit evidence and availability.

| Threat                    | Control                                                  |
| ------------------------- | -------------------------------------------------------- |
| Cross-tenant reads/writes | Membership-derived RLS and composite tenant FKs          |
| Topic spoofing            | MQTT topic IDs must equal validated payload IDs          |
| Replay/out-of-order data  | Idempotency key plus monotonic source sequence           |
| Stale telemetry           | Freshness policy, incident and Safety Gate rejection     |
| Superseded-plan command   | Current plan ID/version check at cloud and edge          |
| Excess charging power     | Asset and site power checks, then local protection       |
| UI bypass                 | UI never talks to devices; command chain is server-owned |
| Audit tampering           | No authenticated mutation policy plus immutable trigger  |
| Secret exposure           | Adapters store a secret reference, never the credential  |
| Compromised cloud         | Edge revalidates every command and supports override     |

Production requires outbound mTLS from each edge, per-site MQTT ACLs, managed
secrets, JWT validation, MFA for privileged roles, rate limiting, signed
software updates and tested incident response.
