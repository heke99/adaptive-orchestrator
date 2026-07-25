import { MetricCard, ProgressBar, Section, Sparkline, StatusPill } from "@adaptive/ui";
import { PowerChart } from "@/components/power-chart";
import { chargers, planActions, tasks, vehicles } from "@/lib/demo-data";

export default function OverviewPage() {
  const activeVehicles = vehicles.filter((vehicle) => vehicle.status !== "offline").length;
  const faulted = vehicles.filter((vehicle) => vehicle.status === "faulted").length;
  const atRisk = tasks.filter((task) => task.status === "at_risk").length;
  const chargingLoad = chargers.reduce((sum, charger) => sum + charger.activePowerKw, 0);

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OPERATIONS / LIVE SHADOW</div>
          <h1>Operational overview</h1>
          <p>Fleet, production risk and site energy—one explainable operating picture.</p>
        </div>
        <div className="freshness">
          <span className="live-dot" />
          All critical data current
          <small>Last event 2.1 s ago</small>
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="SITE POWER" value="328 kW" detail="of 450 kW grid limit" tone="normal">
          <ProgressBar value={72.9} label="Site power utilization" />
        </MetricCard>
        <MetricCard
          label="CHARGING LOAD"
          value={`${chargingLoad.toFixed(1)} kW`}
          detail="5 active sessions"
          tone="good"
        >
          <Sparkline values={[46, 48, 61, 68, 82, 88, 87.5]} label="Charging load trend" />
        </MetricCard>
        <MetricCard
          label="FLEET AVAILABLE"
          value={`${activeVehicles - faulted} / ${vehicles.length}`}
          detail={`${faulted} fault · 5 charging`}
          tone="warning"
        >
          <div className="mini-chips">
            <span>14 ready</span>
            <span>5 charge</span>
            <span>1 fault</span>
          </div>
        </MetricCard>
        <MetricCard
          label="TASKS AT RISK"
          value={String(atRisk)}
          detail="2 require review"
          tone="danger"
        >
          <div className="risk-change">+2 since last plan</div>
        </MetricCard>
        <MetricCard label="JULY SAVING" value="3 969 kr" detail="86% confidence" tone="good">
          <div className="evidence-label">CALCULATED · BASELINE V1</div>
        </MetricCard>
      </div>

      <div className="overview-grid">
        <Section
          title="Power envelope"
          eyebrow="SITE ENERGY · kW"
          action={
            <div className="chart-legend">
              <span className="actual">Actual</span>
              <span className="optimized">Optimized</span>
              <span className="limit">Limit</span>
            </div>
          }
          className="power-panel"
        >
          <PowerChart />
        </Section>
        <Section title="Operational risk" eyebrow="NEXT 90 MINUTES">
          <div className="risk-list">
            <div className="risk-item risk-high">
              <div>
                <StatusPill tone="danger">HIGH</StatusPill>
                <strong>AGV-17 drive fault</strong>
              </div>
              <p>WO-0006 risks a 14-minute delay at Line B.</p>
              <small>Proposed: reassign to AGV-12</small>
            </div>
            <div className="risk-item risk-medium">
              <div>
                <StatusPill tone="warning">MEDIUM</StatusPill>
                <strong>CH-08 unavailable</strong>
              </div>
              <p>Two charging windows moved after 13:30.</p>
              <small>Grid limit remains protected</small>
            </div>
            <div className="risk-item">
              <div>
                <StatusPill tone="info">WATCH</StatusPill>
                <strong>Line A production peak</strong>
              </div>
              <p>18 tasks enter the queue within 45 minutes.</p>
              <small>Plan v18 includes reserve capacity</small>
            </div>
          </div>
        </Section>
      </div>

      <Section
        title="Current plan actions"
        eyebrow="PLAN V18 · REVIEW REQUIRED"
        action={
          <a className="text-link" href="/planning">
            Review full plan →
          </a>
        }
      >
        <div className="action-table">
          <div className="table-head">
            <span>Window</span>
            <span>Asset</span>
            <span>Decision</span>
            <span>Impact</span>
            <span>Why</span>
          </div>
          {planActions.map((action) => (
            <div className="table-row" key={`${action.time}-${action.asset}`}>
              <span className="mono">{action.time}</span>
              <strong>{action.asset}</strong>
              <span>{action.action}</span>
              <StatusPill tone={action.tone}>{action.impact}</StatusPill>
              <span className="muted">{action.reason}</span>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
