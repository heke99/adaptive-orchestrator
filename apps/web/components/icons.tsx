import type { SVGProps } from "react";

export function Icon({
  name,
  ...props
}: SVGProps<SVGSVGElement> & {
  name: "overview" | "fleet" | "charging" | "tasks" | "energy" | "planning" | "roi" | "admin";
}) {
  const paths = {
    overview: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
    fleet: "M3 11h18l-2-5H5l-2 5Zm1 2v5h2v2h3v-2h6v2h3v-2h2v-5H4Zm4 3H6v-2h2v2Zm10 0h-2v-2h2v2Z",
    charging: "M11 21h-1l1-7H7.5a.5.5 0 0 1-.4-.8l6-10.2h1l-1 7h3.5a.5.5 0 0 1 .4.8L11 21Z",
    tasks: "M5 4h14v16H5V4Zm3 4h8M8 12h8M8 16h5",
    energy: "M3 13h4l2-6 4 11 2-6h6",
    planning: "M4 5h16v15H4V5Zm4-2v4m8-4v4M4 10h16m-12 4h3m2 0h3",
    roi: "M4 19V5m0 14h17M7 15l4-4 3 2 6-7",
    admin: "M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm0 5v8m-4-4h8",
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d={paths[name]} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
