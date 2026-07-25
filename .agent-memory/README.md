# Project memory

This directory is the durable resume layer for Adaptive Orchestrator. It records
verified state, decisions, blockers and exact next work; it is not a substitute
for code or tests.

Authority order:

1. current code and database schema;
2. executed tests and runtime evidence;
3. canonical documentation and active decisions;
4. this memory;
5. session history.

Start with `current-state.md`, `open-blockers.md` and `next-actions.md`.
