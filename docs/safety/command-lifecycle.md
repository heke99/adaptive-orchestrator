# Command lifecycle

Normal states:

`draft → validated → authorized → queued → dispatched → acknowledged → executing → succeeded`

Shadow mode terminates an authorized/queued command at `shadow_dispatched`.
Alternative terminal states are `rejected`, `expired`, `cancelled`, `failed`
and `rolled_back`.

The transition map exists in both the TypeScript policy package and an atomic
PostgreSQL function with optimistic version checking. A command idempotency key
is unique per tenant. Old, terminal or duplicate commands cannot be replayed.
The edge records its own immutable decision evidence.
