import { MetricCard, Section, StatusPill } from "@adaptive/ui";

export default function AdminPage() {
  return (
    <main>
      <header>
        <div>
          <small>ADAPTIVE / PLATFORM CONTROL</small>
          <h1>Tenant operations</h1>
          <p>Internal administration for pilots, policy versions and integration readiness.</p>
        </div>
        <StatusPill tone="warning">SHADOW-ONLY RELEASE</StatusPill>
      </header>
      <div className="metric-grid">
        <MetricCard label="TENANTS" value="1" detail="1 active pilot" tone="good" />
        <MetricCard label="SITES" value="1" detail="LKP-01 current" />
        <MetricCard label="EDGE AGENTS" value="1 / 1" detail="last heartbeat 2.1 s" tone="good" />
        <MetricCard label="OPEN INCIDENTS" value="2" detail="0 safety critical" tone="warning" />
      </div>
      <Section title="Pilot environments" eyebrow="TENANT ISOLATION">
        <div className="tenant-row">
          <div className="monogram">GI</div>
          <div>
            <strong>Gridex Industrial</strong>
            <small>tenant 000…001 · Europe/Stockholm</small>
          </div>
          <span>Linköping Pilot</span>
          <StatusPill tone="good">ACTIVE</StatusPill>
          <a href="http://localhost:3000">Open portal →</a>
        </div>
      </Section>
      <div className="columns">
        <Section title="Release gates" eyebrow="0.1.0">
          {[
            "TypeScript contracts",
            "Tenant RLS",
            "Safety Gate",
            "Optimizer constraints",
            "Immutable audit",
          ].map((gate) => (
            <div className="gate" key={gate}>
              <span>✓</span>
              <strong>{gate}</strong>
              <StatusPill tone="good">VERIFIED</StatusPill>
            </div>
          ))}
          <div className="gate">
            <span>—</span>
            <strong>Physical device validation</strong>
            <StatusPill tone="warning">EXTERNAL</StatusPill>
          </div>
        </Section>
        <Section title="Policy ownership" eyebrow="CANONICAL">
          <dl>
            <div>
              <dt>Authentication</dt>
              <dd>Supabase Auth</dd>
            </div>
            <div>
              <dt>Tenant authorization</dt>
              <dd>PostgreSQL RLS</dd>
            </div>
            <div>
              <dt>Business API</dt>
              <dd>Fastify Control API</dd>
            </div>
            <div>
              <dt>Optimization</dt>
              <dd>OR-Tools CP-SAT</dd>
            </div>
            <div>
              <dt>Physical authority</dt>
              <dd>Local Safety Gate</dd>
            </div>
          </dl>
        </Section>
      </div>
    </main>
  );
}
