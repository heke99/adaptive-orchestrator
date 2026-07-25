import { Section, StatusPill } from "@adaptive/ui";
import { auditEntries } from "@/lib/demo-data";

const adapters = [
  { name: "Open-RMF", scope: "Fleet tasks", detail: "Mock contract", status: "ready" },
  { name: "VDA 5050", scope: "AGV state/order", detail: "Mock contract", status: "ready" },
  { name: "OpenEMS", scope: "Site energy", detail: "Mock contract", status: "ready" },
  { name: "Modbus", scope: "Meters/chargers", detail: "Register map required", status: "blocked" },
  { name: "OPC UA", scope: "MES/SCADA", detail: "Node map required", status: "blocked" },
  { name: "OCPP", scope: "Charging stations", detail: "Mock contract", status: "ready" },
  { name: "Toyota T-ONE", scope: "Fleet control", detail: "OEM docs required", status: "blocked" },
  {
    name: "Toyota I_Site",
    scope: "Truck telemetry",
    detail: "OEM docs required",
    status: "blocked",
  },
] as const;

export default function AdministrationPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PLATFORM / ADMINISTRATION</div>
          <h1>Administration</h1>
          <p>Site policy, adapter readiness and immutable activity history.</p>
        </div>
        <button className="primary-button">Add connector</button>
      </div>
      <div className="two-column">
        <Section title="Site policy" eyebrow="LKP-01 · VERSION 4">
          <div className="definition-list">
            <div>
              <span>Grid limit</span>
              <strong>450 kW</strong>
            </div>
            <div>
              <span>Minimum SoC</span>
              <strong>15%</strong>
            </div>
            <div>
              <span>Maximum battery temp.</span>
              <strong>50 °C</strong>
            </div>
            <div>
              <span>Telemetry freshness</span>
              <strong>120 seconds</strong>
            </div>
            <div>
              <span>Command max age</span>
              <strong>30 seconds</strong>
            </div>
            <div>
              <span>Control mode</span>
              <StatusPill tone="warning">SHADOW</StatusPill>
            </div>
          </div>
        </Section>
        <Section title="Access" eyebrow="TENANT MEMBERSHIP">
          <div className="member-list">
            <div>
              <span className="avatar">SH</span>
              <p>
                <strong>Shift Operator</strong>
                <small>site_operator · LKP-01</small>
              </p>
              <StatusPill tone="good">ACTIVE</StatusPill>
            </div>
            <div>
              <span className="avatar">EL</span>
              <p>
                <strong>Energy Lead</strong>
                <small>energy_manager · LKP-01</small>
              </p>
              <StatusPill tone="good">ACTIVE</StatusPill>
            </div>
            <div>
              <span className="avatar">PA</span>
              <p>
                <strong>Platform Admin</strong>
                <small>tenant_admin · All sites</small>
              </p>
              <StatusPill tone="good">MFA</StatusPill>
            </div>
          </div>
        </Section>
      </div>
      <Section title="Integration readiness" eyebrow="CANONICAL ADAPTERS">
        <div className="adapter-grid">
          {adapters.map(({ name, scope, detail, status }) => (
            <article key={name}>
              <div className="adapter-icon">{name.slice(0, 2).toUpperCase()}</div>
              <div>
                <strong>{name}</strong>
                <small>{scope}</small>
              </div>
              <p>{detail}</p>
              <StatusPill tone={status === "ready" ? "good" : "warning"}>
                {status.toUpperCase()}
              </StatusPill>
            </article>
          ))}
        </div>
      </Section>
      <Section title="Audit trail" eyebrow="IMMUTABLE · RECENT EVENTS">
        <div className="audit-table">
          {auditEntries.map(([time, event, resource, actor]) => (
            <div key={`${time}-${event}`}>
              <time>{time}</time>
              <code>{event}</code>
              <strong>{resource}</strong>
              <span>{actor}</span>
              <a href="#">Inspect →</a>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
