# Verification matrix

| Check                                 | Status     | Evidence                                       |
| ------------------------------------- | ---------- | ---------------------------------------------- |
| pnpm install                          | VERIFIED   | lockfile resolved; approved native builds ran  |
| TypeScript lint                       | VERIFIED   | `pnpm lint`                                    |
| TypeScript strict typecheck           | VERIFIED   | `pnpm typecheck`                               |
| TypeScript unit/API/integration tests | VERIFIED   | 32 tests across 8 files                        |
| Next.js/admin production build        | VERIFIED   | both Next.js 16 builds                         |
| Python pytest                         | VERIFIED   | optimizer/simulator/forecast tests             |
| Python Ruff                           | VERIFIED   | all Python sources                             |
| Python mypy strict                    | VERIFIED   | 11 source files                                |
| Full 20/10/120 demo                   | VERIFIED   | 120 generated actions, no critical risk        |
| Supabase migration runtime            | NOT RUN    | Docker unavailable                             |
| pgTAP/RLS runtime                     | NOT RUN    | Docker unavailable                             |
| MQTT/NATS live integration            | NOT RUN    | Docker unavailable                             |
| Docker image build                    | NOT RUN    | Docker executable unavailable                  |
| GitHub Actions                        | NOT RUN    | no remote workflow run in delivery environment |
| Physical/OEM integration              | UNVERIFIED | external contracts and hardware required       |
