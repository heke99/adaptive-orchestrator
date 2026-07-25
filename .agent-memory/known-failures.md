# Known failures

- Docker executable is unavailable in the delivery environment. Compose builds
  and live MQTT/NATS/Supabase flows are therefore not run here.
- Local `pnpm` initially tried a locked system cache. Verification succeeded
  with a task-specific cache; this is environmental and not stored in project
  configuration.
- A naive all-vehicle/all-slot optimizer search timed out at pilot scale. The
  formulation now uses deterministic candidate fleet/time windows and produced
  a 120-action plan in the full demonstration.
