import { MetricCard, ProgressBar, Section, StatusPill } from "@adaptive/ui";
import { chargers, vehicles } from "@/lib/demo-data";

export default function ChargingPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ENERGY / CHARGING</div>
          <h1>Charging</h1>
          <p>Actual power, reservations and planned charging windows.</p>
        </div>
        <StatusPill tone="good">87.5 kW ACTIVE</StatusPill>
      </div>
      <div className="metric-grid compact">
        <MetricCard label="AVAILABLE" value="4" detail="of 10 chargers" tone="good" />
        <MetricCard label="ACTIVE" value="5" detail="87.5 kW total" />
        <MetricCard label="FAULTED" value="1" detail="CH-08 contactor" tone="danger" />
        <MetricCard label="NEXT PEAK" value="298 kW" detail="30 kW below unoptimized" tone="good" />
      </div>
      <Section title="Charger board" eyebrow="LIVE + PLANNED">
        <div className="charger-grid">
          {chargers.map((charger, index) => {
            const vehicle = vehicles.find((item) => item.id === charger.connectedVehicleId);
            return (
              <article className={`charger-card charger-${charger.status}`} key={charger.id}>
                <header>
                  <div>
                    <small>{charger.externalId}</small>
                    <strong>{charger.name}</strong>
                  </div>
                  <StatusPill
                    tone={
                      charger.status === "faulted"
                        ? "danger"
                        : charger.status === "charging"
                          ? "info"
                          : "good"
                    }
                  >
                    {charger.status}
                  </StatusPill>
                </header>
                <div className="charger-power">
                  <strong>{charger.activePowerKw.toFixed(1)}</strong>
                  <span>/ {charger.maxPowerKw} kW</span>
                </div>
                <ProgressBar
                  value={(charger.activePowerKw / charger.maxPowerKw) * 100}
                  tone={charger.status === "faulted" ? "red" : "blue"}
                  label={`${charger.name} power`}
                />
                <dl>
                  <div>
                    <dt>Connected</dt>
                    <dd>{vehicle?.externalId ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Next window</dt>
                    <dd>
                      {charger.status === "faulted"
                        ? "Blocked"
                        : `${12 + Math.floor(index / 2)}:${index % 2 ? "30" : "05"}`}
                    </dd>
                  </div>
                  <div>
                    <dt>Reservation</dt>
                    <dd>{index < 7 ? `AGV-${String(20 - index).padStart(2, "0")}` : "None"}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      </Section>
    </>
  );
}
