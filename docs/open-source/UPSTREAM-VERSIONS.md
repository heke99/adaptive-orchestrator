# Upstream versions

Pinned runtime versions in this repository:

| Component     | Version                                  |
| ------------- | ---------------------------------------- |
| Node.js image | 22                                       |
| Next.js       | resolved in `pnpm-lock.yaml`             |
| OR-Tools      | resolved in `services/optimizer/uv.lock` |
| Mosquitto     | 2.0.22                                   |
| NATS          | 2.11.6                                   |
| Prometheus    | 3.5.0                                    |
| Grafana       | 12.1.0                                   |

Open-RMF, OpenEMS, VDA 5050, PyModbus, open62541, CitrineOS, Eclipse Ditto,
Keycloak and HiGHS are not installed or pinned yet because their production
adapters need customer/OEM choices. Pin an exact release and commit during that
adapter's implementation.
