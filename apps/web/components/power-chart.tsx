import { energySeries } from "@/lib/demo-data";

export function PowerChart() {
  const width = 760;
  const height = 250;
  const left = 42;
  const top = 18;
  const chartWidth = width - left - 12;
  const chartHeight = height - top - 32;
  const max = 500;
  const path = (key: "actual" | "optimized" | "limit") =>
    energySeries
      .map((point, index) => {
        const x = left + (index / (energySeries.length - 1)) * chartWidth;
        const y = top + chartHeight - (point[key] / max) * chartHeight;
        return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  const area = `${path("actual")} L${left + chartWidth} ${top + chartHeight} L${left} ${top + chartHeight} Z`;

  return (
    <svg
      className="power-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Actual and optimized site power against the grid limit"
    >
      <defs>
        <linearGradient id="powerFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#59e1c1" stopOpacity=".22" />
          <stop offset="100%" stopColor="#59e1c1" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 100, 200, 300, 400, 500].map((value) => {
        const y = top + chartHeight - (value / max) * chartHeight;
        return (
          <g key={value}>
            <line x1={left} x2={left + chartWidth} y1={y} y2={y} className="grid-line" />
            <text x={left - 9} y={y + 4} textAnchor="end" className="axis-label">
              {value}
            </text>
          </g>
        );
      })}
      <path d={area} fill="url(#powerFill)" />
      <path d={path("limit")} className="limit-line" />
      <path d={path("actual")} className="actual-line" />
      <path d={path("optimized")} className="optimized-line" />
      {[0, 4, 8, 12, 16, 20, 23].map((hour) => (
        <text
          key={hour}
          x={left + (hour / 23) * chartWidth}
          y={height - 7}
          textAnchor="middle"
          className="axis-label"
        >
          {String(hour).padStart(2, "0")}:00
        </text>
      ))}
    </svg>
  );
}
