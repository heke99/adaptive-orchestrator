# Service boundaries

| Module                          | Responsibility                                   | Must not own                     |
| ------------------------------- | ------------------------------------------------ | -------------------------------- |
| `apps/web`                      | Operator UI and BFF                              | Optimization, RLS, safety policy |
| `services/control-api`          | Business API, advisory workflow, orchestration   | Direct device control            |
| `services/optimizer`            | CP-SAT model and infeasible diagnostics          | Authorization or persistence     |
| `services/simulator`            | Deterministic pilot inputs and faults            | Production truth                 |
| `services/telemetry-ingestor`   | Validation, deduplication, current state, events | OEM control                      |
| `services/forecast`             | Baseline forecasts and risk features             | Plan approval                    |
| `edge/runtime`                  | Final local Safety Gate and shadow dispatch      | Cloud business policy            |
| `packages/roi-model`            | Reproducible value calculation                   | Billing                          |
| `adapters/integration-adapters` | Protocol mapping seams and mocks                 | Canonical domain ownership       |

Additional plan, explanation, audit and ROI services remain modules in the
control plane until scale or deployment isolation justifies separate
processes. This avoids empty services and duplicate business endpoints.
