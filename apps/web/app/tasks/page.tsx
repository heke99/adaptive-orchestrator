import { Section, StatusPill } from "@adaptive/ui";
import { tasks, vehicles } from "@/lib/demo-data";

export default function TasksPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PRODUCTION / WORK QUEUE</div>
          <h1>Tasks</h1>
          <p>120 transport orders across Line A and Line B.</p>
        </div>
        <div className="filter-group">
          <button className="filter active">All 120</button>
          <button className="filter">At risk 6</button>
          <button className="filter">Critical 6</button>
        </div>
      </div>
      <Section title="Priority queue" eyebrow="SORTED BY RISK AND DEADLINE">
        <div className="asset-table task-table">
          <div className="asset-head">
            <span>Order</span>
            <span>Line</span>
            <span>Priority</span>
            <span>Deadline</span>
            <span>Assignment</span>
            <span>Energy</span>
            <span>Risk</span>
          </div>
          {tasks.slice(0, 32).map((task) => (
            <div className="asset-row" key={task.id}>
              <span>
                <strong>{task.externalId}</strong>
                <small>{task.title}</small>
              </span>
              <span>{task.productionLine}</span>
              <span className="priority-dots">
                {Array.from({ length: 5 }, (_, index) => (
                  <i className={index < task.priority ? "filled" : ""} key={index} />
                ))}
              </span>
              <span className="mono">
                {new Date(task.deadline).toISOString().slice(11, 16)} UTC
              </span>
              <span>
                {vehicles.find((vehicle) => vehicle.id === task.assignedVehicleId)?.externalId ??
                  "Unassigned"}
              </span>
              <span className="mono">{task.estimatedEnergyKwh.toFixed(1)} kWh</span>
              <StatusPill
                tone={task.riskScore > 0.7 ? "danger" : task.riskScore > 0.35 ? "warning" : "good"}
              >
                {Math.round(task.riskScore * 100)}%
              </StatusPill>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
