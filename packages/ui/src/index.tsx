import type { ReactNode } from "react";

export function MetricCard(props: {
  label: string;
  value: string;
  detail: string;
  tone?: "normal" | "good" | "warning" | "danger";
  children?: ReactNode;
}) {
  return (
    <article className={`metric-card tone-${props.tone ?? "normal"}`}>
      <div className="metric-label">{props.label}</div>
      <div className="metric-value">{props.value}</div>
      <div className="metric-detail">{props.detail}</div>
      {props.children}
    </article>
  );
}

export function StatusPill(props: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warning" | "danger" | "info";
}) {
  return <span className={`status-pill status-${props.tone ?? "neutral"}`}>{props.children}</span>;
}

export function Section(props: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${props.className ?? ""}`}>
      <header className="panel-header">
        <div>
          {props.eyebrow ? <div className="eyebrow">{props.eyebrow}</div> : null}
          <h2>{props.title}</h2>
        </div>
        {props.action}
      </header>
      {props.children}
    </section>
  );
}

export function ProgressBar(props: {
  value: number;
  tone?: "teal" | "amber" | "red" | "blue";
  label: string;
}) {
  const value = Math.max(0, Math.min(100, props.value));
  return (
    <div className="progress-wrap" aria-label={props.label}>
      <div className="progress-track">
        <div
          className={`progress-fill progress-${props.tone ?? "teal"}`}
          style={{ width: `${value}%` }}
        />
      </div>
      <span>{Math.round(value)}%</span>
    </div>
  );
}

export function Sparkline(props: {
  values: number[];
  color?: string;
  height?: number;
  label: string;
}) {
  const width = 180;
  const height = props.height ?? 44;
  const min = Math.min(...props.values);
  const max = Math.max(...props.values);
  const range = max - min || 1;
  const points = props.values
    .map((value, index) => {
      const x = (index / Math.max(1, props.values.length - 1)) * width;
      const y = height - ((value - min) / range) * (height - 6) - 3;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={props.label}
    >
      <polyline points={points} fill="none" stroke={props.color ?? "#57e4c2"} strokeWidth="2.5" />
    </svg>
  );
}

export function EmptyState(props: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <div className="empty-orbit" aria-hidden="true" />
      <strong>{props.title}</strong>
      <p>{props.detail}</p>
    </div>
  );
}
