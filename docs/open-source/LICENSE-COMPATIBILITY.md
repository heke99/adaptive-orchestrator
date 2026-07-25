# License compatibility

This is an engineering inventory, not legal advice. Confirm obligations with
legal counsel before distributing binaries, edge images or modified upstream
code.

| Project              | License                | MVP treatment                                            |
| -------------------- | ---------------------- | -------------------------------------------------------- |
| Open-RMF             | Apache-2.0             | External adapter target; notices required if distributed |
| OR-Tools             | Apache-2.0             | Python binary dependency                                 |
| HiGHS                | MIT for standard build | Future dependency; retain notice                         |
| OpenEMS Edge/Backend | EPL-2.0                | External process target; modifications need review       |
| OpenEMS UI           | AGPL-3.0               | Not used                                                 |
| open62541            | MPL-2.0                | External edge library; modified files stay MPL           |
| CitrineOS            | Apache-2.0             | External OCPP process target                             |
| PyModbus             | BSD                    | Future dependency; retain notice                         |
| Mosquitto            | EPL-2.0 / EDL-1.0      | Unmodified broker container                              |
| NATS                 | Apache-2.0             | Unmodified server container                              |
| Prometheus           | Apache-2.0             | Unmodified container                                     |
| Grafana              | AGPL-3.0               | Unmodified internal operations container                 |

Avoid copying reciprocal-license source into proprietary modules. Keep
process-level boundaries and ship upstream notices/source offers where
required.
