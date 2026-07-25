import { MetricCard, Section, StatusPill } from "@adaptive/ui";

export default function RoiPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">VALUE / JULY 2026</div>
          <h1>Return on optimization</h1>
          <p>Versioned baseline comparison with explicit evidence quality.</p>
        </div>
        <StatusPill tone="info">86% CONFIDENCE</StatusPill>
      </div>
      <div className="metric-grid">
        <MetricCard label="TOTAL SAVING" value="3 969 kr" detail="July month-to-date" tone="good" />
        <MetricCard
          label="ENERGY COST"
          value="1 880 kr"
          detail="calculated reduction"
          tone="good"
        />
        <MetricCard label="PEAK AVOIDANCE" value="459 kr" detail="56 kW reduction" />
        <MetricCard label="DOWNTIME" value="1 505 kr" detail="43 min avoided" />
        <MetricCard label="BATTERY WEAR" value="125 kr" detail="estimated" />
      </div>
      <div className="two-column">
        <Section title="Actual vs shadow" eyebrow="BASELINE V1 · TARIFF V3">
          <div className="roi-bars">
            <div>
              <span>Actual operation</span>
              <i>
                <b style={{ width: "100%" }} />
              </i>
              <strong>15 800 kr</strong>
            </div>
            <div>
              <span>Shadow optimized</span>
              <i>
                <b className="optimized-bar" style={{ width: "88%" }} />
              </i>
              <strong>13 920 kr</strong>
            </div>
            <div>
              <span>Contracted baseline</span>
              <i>
                <b className="baseline-bar" style={{ width: "96%" }} />
              </i>
              <strong>15 200 kr</strong>
            </div>
          </div>
          <div className="evidence-strip">
            <StatusPill tone="good">MEASURED 72%</StatusPill>
            <StatusPill tone="info">CALCULATED 14%</StatusPill>
            <StatusPill tone="warning">ESTIMATED 14%</StatusPill>
          </div>
        </Section>
        <Section title="Calculation provenance" eyebrow="REPRODUCIBLE">
          <div className="definition-list">
            <div>
              <span>Method</span>
              <strong>Actual vs shadow v2</strong>
            </div>
            <div>
              <span>Baseline</span>
              <strong>July 2026 · version 1</strong>
            </div>
            <div>
              <span>Tariff</span>
              <strong>SE3 Industrial · version 3</strong>
            </div>
            <div>
              <span>Coverage</span>
              <strong>86% measured intervals</strong>
            </div>
            <div>
              <span>Approved by</span>
              <strong>Awaiting finance review</strong>
            </div>
          </div>
        </Section>
      </div>
      <Section title="Assumptions" eyebrow="DISCLOSED">
        <ul className="assumption-list">
          <li>Production volume is normalized against the signed baseline period.</li>
          <li>Shadow and actual operation use the same accepted work orders.</li>
          <li>Downtime avoidance uses the customer-approved 35 kr/min cost model.</li>
          <li>Battery wear is estimated from equivalent full cycles and replacement cost.</li>
        </ul>
      </Section>
    </>
  );
}
