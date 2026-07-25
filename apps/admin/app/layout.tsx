import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "Adaptive Platform Administration",
  description: "Cross-tenant platform operations",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
