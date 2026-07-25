import { MetricCard, Section, Sparkline, StatusPill } from "@adaptive/ui";
import { PowerChart } from "@/components/power-chart";
import { energySeries } from "@/lib/demo-data";

export default function EnergyPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SITE / ENERGY</div>
          <h1>Energy</h1>
          <p>Grid import, forecasts, tariff exposure and optimization impact.</p>
        </div>
        <StatusPill tone="good">122 kW HEADROOM</StatusPill>
      </div>
      <div className="metric-grid">
        <MetricCard label="GRID IMPORT" value="328 kW" detail="73% of limit">
          <Sparkline values={energySeries.map((point) => point.actual)} label="Grid import trend" />
        </MetricCard>
        <MetricCard label="BASE LOAD" value="240.5 kW" detail="Forecast +1.8%" />
        <MetricCard label="CHARGING" value="87.5 kW" detail="5 sessions" tone="good" />
        <MetricCard label="SPOT PRICE" value="0.82 kr" detail="per kWh · SE3" />
        <MetricCard label="SOLAR" value="41.2 kW" detail="Forecast 44 kW" tone="good" />
      </div>
      <Section
        title="Actual vs optimized envelope"
        eyebrow="24-HOUR FORECAST"
        action={
          <div className="chart-legend">
            <span className="actual">Actual</span>
            <span className="optimized">Optimized</span>
            <span className="limit">Limit</span>
          </div>
        }
      >
        <PowerChart />
      </Section>
      <div className="two-column">
        <Section title="Tariff windows" eyebrow="ACTIVE VERSION 3">
          <div className="definition-list">
            <div>
              <span>06:00–09:00</span>
              <strong>Peak · 1.80 kr/kWh</strong>
            </div>
            <div>
              <span>09:00–18:00</span>
              <strong>Day · 0.82 kr/kWh</strong>
            </div>
            <div>
              <span>18:00–06:00</span>
              <strong>Off-peak · 0.54 kr/kWh</strong>
            </div>
            <div>
              <span>Demand charge</span>
              <strong>8.20 kr/kW</strong>
            </div>
          </div>
        </Section>
        <Section title="Forecast quality" eyebrow="NEXT 8 HOURS">
          <div className="confidence-ring">
            <strong>92%</strong>
            <span>confidence</span>
          </div>
          <p className="muted centered">
            Moving profiles plus calendar and shift features. Last retrained at 00:05 UTC.
          </p>
        </Section>
      </div>
    </>
  );
}
