# Optimizer

FastAPI and OR-Tools CP-SAT service. The model uses five-minute time slots and
jointly assigns capability-compatible vehicles, tasks and charger capacity. It
enforces vehicle/task exclusivity, charger exclusivity, minimum SoC, battery
energy balance and site power limits. Deadlines, price and priority are
objective terms. Infeasible requests return explicit resource gaps; safety
limits are never relaxed.
