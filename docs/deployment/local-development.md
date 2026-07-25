# Local development

```bash
cp .env.example .env
corepack enable
pnpm install
uv sync --project services/optimizer
pnpm supabase:start
pnpm supabase:reset
pnpm dev:infra
pnpm dev
```

Ports: web 3000, admin 3001, Grafana 3002, control API 8000, optimizer
8100, simulator 8200, telemetry health 8300, Prometheus 9090, MQTT 1883,
NATS 4222 and Supabase API 54321.

`docker-compose.yml` intentionally does not duplicate Supabase. The local
Mosquitto anonymous ACL and NATS password are development-only.
