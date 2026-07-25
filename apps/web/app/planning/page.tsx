import { Section, StatusPill } from "@adaptive/ui";
import { PlanControls } from "@/components/plan-controls";
import { planActions } from "@/lib/demo-data";

export default function PlanningPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OPTIMIZATION / PLAN V18</div>
          <h1>Planning</h1>
          <p>An explainable eight-hour plan awaiting operator review.</p>
        </div>
        <StatusPill tone="warning">REVIEW REQUIRED</StatusPill>
      </div>
      <PlanControls />
      <div className="plan-summary">
        <div>
          <small>VALID</small>
          <strong>12:00–20:00 UTC</strong>
        </div>
        <div>
          <small>HORIZON</small>
          <strong>8 hours · 5 min</strong>
        </div>
        <div>
          <small>OPTIMIZER</small>
          <strong>0.1.0 · CP-SAT</strong>
        </div>
        <div>
          <small>OBJECTIVE</small>
          <strong>12 482</strong>
        </div>
        <div>
          <small>INPUT HASH</small>
          <strong className="mono">4a7d…e91c</strong>
        </div>
      </div>
      <div className="two-column plan-columns">
        <Section title="Plan actions" eyebrow={`${planActions.length} HIGHLIGHTED · 138 TOTAL`}>
          <div className="timeline">
            {planActions.map((action) => (
              <article key={`${action.time}-${action.asset}`}>
                <time>{action.time}</time>
                <span className={`timeline-dot timeline-${action.tone}`} />
                <div>
                  <div>
                    <strong>{action.asset}</strong>
                    <StatusPill tone={action.tone}>{action.impact}</StatusPill>
                  </div>
                  <h3>{action.action}</h3>
                  <p>{action.reason}</p>
                </div>
              </article>
            ))}
          </div>
        </Section>
        <div className="stack">
          <Section title="Constraint outcome" eyebrow="HARD LIMITS">
            <div className="constraint-list">
              <div>
                <span>✓</span>
                <p>
                  <strong>Grid power</strong>
                  <small>Peak 398 kW ≤ 450 kW</small>
                </p>
              </div>
              <div>
                <span>✓</span>
                <p>
                  <strong>Minimum SoC</strong>
                  <small>Lowest planned 18% ≥ 15%</small>
                </p>
              </div>
              <div>
                <span>✓</span>
                <p>
                  <strong>Resource conflicts</strong>
                  <small>No overlaps detected</small>
                </p>
              </div>
              <div className="warn">
                <span>!</span>
                <p>
                  <strong>Task deadlines</strong>
                  <small>2 tasks require review</small>
                </p>
              </div>
            </div>
          </Section>
          <Section title="Why this plan?" eyebrow="EXPLANATION">
            <p className="explanation">
              The plan protects six critical deliveries, removes 30 kW from the tariff peak and
              reserves AGV-12 as a substitute for the faulted AGV-17. Charging for AGV-08 is delayed
              because its projected SoC remains above 42%.
            </p>
            <div className="explain-stats">
              <div>
                <strong>−30 kW</strong>
                <small>peak</small>
              </div>
              <div>
                <strong>−412 kr</strong>
                <small>energy</small>
              </div>
              <div>
                <strong>85%</strong>
                <small>confidence</small>
              </div>
            </div>
          </Section>
          <div className="approval-box">
            <div>
              <strong>Operator decision</strong>
              <p>Approval publishes a shadow plan only. No physical command is executed.</p>
            </div>
            <div>
              <button className="danger-button">Reject</button>
              <button className="primary-button">Approve plan</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
