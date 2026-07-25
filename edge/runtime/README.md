# Edge runtime

The edge runtime is the final authority before a device adapter. It re-evaluates
tenant, site, plan version, validity window, freshness, temperature, SoC,
power, overrides, adapter health and idempotency. The MVP always converts an
allowed command into a shadow adapter dispatch.
