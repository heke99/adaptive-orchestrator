import Link from "next/link";
import { Icon } from "./icons";

const navigation = [
  ["Overview", "/", "overview"],
  ["Fleet", "/fleet", "fleet"],
  ["Charging", "/charging", "charging"],
  ["Tasks", "/tasks", "tasks"],
  ["Energy", "/energy", "energy"],
  ["Planning", "/planning", "planning"],
  ["ROI", "/roi", "roi"],
  ["Administration", "/administration", "admin"],
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>
            <strong>Adaptive</strong>
            <small>ORCHESTRATOR</small>
          </span>
        </Link>
        <div className="site-switcher">
          <div className="site-dot" />
          <div>
            <small>ACTIVE SITE</small>
            <strong>Linköping Pilot</strong>
          </div>
          <span>⌄</span>
        </div>
        <nav>
          {navigation.map(([label, href, icon]) => (
            <Link key={href} href={href}>
              <Icon name={icon} width="19" height="19" />
              {label}
              {label === "Planning" ? <span className="nav-badge">1</span> : null}
            </Link>
          ))}
        </nav>
        <div className="edge-card">
          <div className="edge-status">
            <span className="live-dot" />
            Edge connected
          </div>
          <div className="edge-row">
            <span>Freshness</span>
            <strong>2.1 s</strong>
          </div>
          <div className="edge-row">
            <span>Mode</span>
            <strong>SHADOW</strong>
          </div>
        </div>
        <div className="user-card">
          <span className="avatar">SH</span>
          <div>
            <strong>Shift Operator</strong>
            <small>Site operator</small>
          </div>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div>
            <div className="breadcrumb">GRIDEX INDUSTRIAL / LKP-01</div>
            <strong>Linköping Pilot Site</strong>
          </div>
          <div className="topbar-actions">
            <span className="shadow-badge">SHADOW MODE</span>
            <button className="icon-button" type="button" aria-label="Notifications">
              ●
            </button>
            <time>12:00:24 UTC</time>
          </div>
        </header>
        <div className="page">{children}</div>
      </main>
    </div>
  );
}
