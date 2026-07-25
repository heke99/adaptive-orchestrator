# Open-source inventory

No upstream source is vendored in this MVP. The following projects are
integration targets or runtime dependencies.

| Project           | Repository                                       | Use                            |
| ----------------- | ------------------------------------------------ | ------------------------------ |
| Open-RMF          | <https://github.com/open-rmf/rmf>                | Fleet/task adapter target      |
| VDA 5050 JS       | <https://github.com/coatyio/vda-5050-lib.js>     | External protocol reference    |
| OpenEMS           | <https://github.com/OpenEMS/openems>             | Edge energy target             |
| OR-Tools          | <https://github.com/google/or-tools>             | CP-SAT runtime                 |
| HiGHS             | <https://github.com/ERGO-Code/HiGHS>             | Future continuous optimization |
| Eclipse Mosquitto | <https://github.com/eclipse-mosquitto/mosquitto> | MQTT broker                    |
| NATS              | <https://github.com/nats-io/nats-server>         | Durable event transport target |
| Eclipse Ditto     | <https://github.com/eclipse-ditto/ditto>         | Future twin repository         |
| PyModbus          | <https://github.com/pymodbus-dev/pymodbus>       | Modbus edge target             |
| open62541         | <https://github.com/open62541/open62541>         | OPC UA edge target             |
| CitrineOS         | <https://github.com/citrineos/citrineos-core>    | OCPP target                    |
| Keycloak          | <https://github.com/keycloak/keycloak>           | Future enterprise federation   |
| Prometheus        | <https://github.com/prometheus/prometheus>       | Metrics                        |
| Grafana           | <https://github.com/grafana/grafana>             | Internal operations dashboards |

Run `pnpm sbom` for the Node CycloneDX release SBOM. Python and container SBOMs
must be added to the release pipeline before external distribution.
