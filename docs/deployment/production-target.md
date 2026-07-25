# Production target

The target uses managed Supabase, private service networking, per-site edge
identities, mTLS, managed secrets, MQTT ACLs, NATS credentials, centralized
metrics/logs, immutable backups and disaster recovery.

Required before physical control:

- independent safety and electrical review;
- signed OEM/device contracts and hardware-in-the-loop tests;
- command signing, rate limits and local fail-safe behavior;
- high-availability control plane and edge upgrade rollback;
- penetration test and tenant-isolation review;
- alerting SLOs and on-call ownership;
- data retention and privacy approval;
- explicit transition from `shadow_mode`.

Kubernetes is intentionally outside the MVP; introduce it only when measured
operational scale justifies the complexity.
