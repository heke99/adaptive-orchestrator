import mqtt from "mqtt";
import { connect, JSONCodec, type NatsConnection } from "nats";
import type { CanonicalEventEnvelope } from "@adaptive/contracts";
import { InMemoryTelemetryRepository, TelemetryPipeline, type EventPublisher } from "./pipeline.js";

export interface RuntimeOptions {
  mqttUrl: string;
  natsUrl: string;
  staleAfterSeconds: number;
}

export class TelemetryRuntime {
  private nats: NatsConnection | null = null;
  private mqttClient: ReturnType<typeof mqtt.connect> | null = null;
  readonly repository = new InMemoryTelemetryRepository(
    process.env.DEMO_TENANT_ID ?? "00000000-0000-4000-8000-000000000001",
    process.env.DEMO_SITE_ID ?? "00000000-0000-4000-8000-000000000101",
    new Set(
      Array.from(
        { length: 20 },
        (_, index) => `00000000-0000-4000-8000-${String(201 + index).padStart(12, "0")}`,
      ),
    ),
  );

  constructor(private readonly options: RuntimeOptions) {}

  async start(): Promise<void> {
    this.nats = await connect({ servers: this.options.natsUrl });
    const codec = JSONCodec<CanonicalEventEnvelope>();
    const publisher: EventPublisher = {
      publish: async (subject, envelope) => {
        this.nats?.publish(subject, codec.encode(envelope));
      },
    };
    const pipeline = new TelemetryPipeline(
      this.repository,
      publisher,
      this.options.staleAfterSeconds,
    );
    this.mqttClient = mqtt.connect(this.options.mqttUrl, {
      protocolVersion: 5,
      clean: false,
      clientId: `adaptive-telemetry-${process.pid}`,
    });
    await new Promise<void>((resolve, reject) => {
      this.mqttClient?.once("connect", () => resolve());
      this.mqttClient?.once("error", reject);
    });
    await this.mqttClient.subscribeAsync([
      "tenant/+/site/+/vehicle/+/+",
      "tenant/+/site/+/charger/+/+",
      "tenant/+/site/+/meter/+/+",
    ]);
    this.mqttClient.on("message", (topic, payload) => {
      void pipeline.ingest(topic, payload);
    });
  }

  async stop(): Promise<void> {
    await this.mqttClient?.endAsync();
    await this.nats?.drain();
  }
}
