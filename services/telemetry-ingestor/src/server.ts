import Fastify from "fastify";
import { TelemetryConfigSchema } from "@adaptive/config";
import { TelemetryRuntime } from "./runtime.js";

const config = TelemetryConfigSchema.parse(process.env);
const runtime = new TelemetryRuntime({
  mqttUrl: config.MQTT_URL,
  natsUrl: config.NATS_URL,
  staleAfterSeconds: config.TELEMETRY_STALE_AFTER_SECONDS,
});
const app = Fastify({ logger: true });
let ready = false;

app.get("/health", async () => ({ status: "ok", service: "telemetry-ingestor" }));
app.get("/ready", async (_request, reply) =>
  ready
    ? { status: "ready" }
    : reply.code(503).send({ status: "not_ready", reason: "messaging_not_connected" }),
);
app.get("/metrics", async (_request, reply) =>
  reply
    .type("text/plain; version=0.0.4")
    .send(
      [
        "# HELP adaptive_telemetry_ingestor_up Whether the ingestor process is up.",
        "# TYPE adaptive_telemetry_ingestor_up gauge",
        "adaptive_telemetry_ingestor_up 1",
        "# HELP adaptive_telemetry_items_total Accepted items held by this process.",
        "# TYPE adaptive_telemetry_items_total gauge",
        `adaptive_telemetry_items_total ${runtime.repository.items.length}`,
        "",
      ].join("\n"),
    ),
);

try {
  await runtime.start();
  ready = true;
} catch (error) {
  app.log.error(error, "messaging connection failed");
}
await app.listen({ host: "0.0.0.0", port: 8300 });

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void runtime.stop().finally(() => app.close());
  });
}
