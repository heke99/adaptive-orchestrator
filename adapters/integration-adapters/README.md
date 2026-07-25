# Integration adapters

Canonical adapter SDK and deterministic contract mocks for Open-RMF, VDA 5050,
OpenEMS, Modbus, OPC UA, OCPP, Toyota T-ONE, Toyota I_Site, WMS REST and MES
REST. No OEM register, node or proprietary field is guessed.

Production adapters must supply customer/OEM mappings, credentials through an
external secret reference, reconnect behavior and the same contract tests. The
MVP dispatch seam accepts shadow commands only.
