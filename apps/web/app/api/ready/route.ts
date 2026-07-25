export async function GET() {
  const controlApi = process.env.CONTROL_API_URL ?? "http://localhost:8000";
  try {
    const response = await fetch(`${controlApi}/ready`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    return Response.json(
      { status: response.ok ? "ready" : "not_ready", controlApi: response.status },
      { status: response.ok ? 200 : 503 },
    );
  } catch {
    return Response.json({ status: "not_ready", controlApi: "offline" }, { status: 503 });
  }
}
