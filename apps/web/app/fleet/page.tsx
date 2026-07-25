import { ProgressBar, Section, StatusPill } from "@adaptive/ui";
import { vehicles } from "@/lib/demo-data";

const tone = (status: string) =>
  status === "faulted"
    ? "danger"
    : status === "charging"
      ? "info"
      : status === "busy"
        ? "warning"
        : "good";

export default function FleetPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ASSETS / VEHICLES</div>
          <h1>Fleet</h1>
          <p>Operational state, battery health and work readiness.</p>
        </div>
        <button className="secondary-button">Export snapshot</button>
      </div>
      <Section title="20 registered vehicles" eyebrow="CURRENT STATE">
        <div className="asset-table">
          <div className="asset-head">
            <span>Vehicle</span>
            <span>Status</span>
            <span>SoC</span>
            <span>SoH</span>
            <span>Temperature</span>
            <span>Current task</span>
            <span>Last seen</span>
          </div>
          {vehicles.map((vehicle) => (
            <div className="asset-row" key={vehicle.id}>
              <span>
                <strong>{vehicle.name}</strong>
                <small>{vehicle.capabilities.join(" · ")}</small>
              </span>
              <StatusPill tone={tone(vehicle.status)}>{vehicle.status.toUpperCase()}</StatusPill>
              <ProgressBar
                value={vehicle.soc * 100}
                tone={vehicle.soc < 0.25 ? "red" : vehicle.soc < 0.4 ? "amber" : "teal"}
                label={`${vehicle.name} state of charge`}
              />
              <span className="mono">{Math.round(vehicle.soh * 100)}%</span>
              <span className="mono">{vehicle.temperatureC} °C</span>
              <span>
                {vehicle.currentTaskId ?? "—"}
                <small>Next: {vehicle.nextTaskId}</small>
              </span>
              <span className="fresh-cell">
                <span className="live-dot" />
                2.1 s
              </span>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
