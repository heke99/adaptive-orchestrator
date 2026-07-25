"use client";

import { useState } from "react";

export function PlanControls() {
  const [state, setState] = useState<"idle" | "working" | "complete" | "error">("idle");
  const [message, setMessage] = useState("Plan v18 is awaiting operator review.");

  async function createPlan() {
    setState("working");
    setMessage("Running optimizer…");
    try {
      const response = await fetch(
        "/api/control/v1/sites/00000000-0000-4000-8000-000000000101/optimization-runs",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ horizonMinutes: 480 }),
        },
      );
      if (!response.ok) throw new Error("optimizer unavailable");
      setState("complete");
      setMessage("A new review-required plan was created.");
    } catch {
      setState("error");
      setMessage("Control API is offline. Start the API and optimizer, then retry.");
    }
  }

  return (
    <div className="plan-controls">
      <div>
        <span className={`control-state control-${state}`} />
        {message}
      </div>
      <button
        className="primary-button"
        type="button"
        onClick={() => void createPlan()}
        disabled={state === "working"}
      >
        {state === "working" ? "Optimizing…" : "Run new plan"}
      </button>
    </div>
  );
}
