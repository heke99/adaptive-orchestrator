# Open blockers

## Runtime verification blocker

Docker and a local Supabase daemon are required to execute Compose, migrations,
pgTAP and the physical MQTT→NATS integration. Files and CI jobs exist; runtime
status must remain `NOT RUN` until those tools are available.

## External adapter blockers

- Toyota T-ONE/I_Site licensed contracts and sandbox
- customer WMS/MES schemas and credentials
- Modbus register maps and safe writable ranges
- OPC UA namespaces/node IDs/certificates
- selected OCPP/VDA/RMF vendor versions and hardware

These block real providers only. Interfaces, mocks and contract tests exist.
