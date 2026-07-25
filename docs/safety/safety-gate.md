# Safety Gate

No output travels directly from UI or optimizer to equipment:

`plan → validator → policy → authorization → edge queue → local Safety Gate → adapter`.

The gate rejects tenant/site/asset mismatch, superseded plan version, invalid
time window, stale state, excessive temperature or power, minimum-SoC breach,
uncontrollable assets, unhealthy adapters, duplicate commands, missing
authorization and active override.

The MVP is hard-locked to shadow mode in TypeScript, adapter contracts and the
database (`check (shadow_mode)`). A shadow acceptance means the contract was
evaluated; it never means physical execution.

Certified electrical protection, collision avoidance, PLCs and emergency stops
remain independent physical authorities.
