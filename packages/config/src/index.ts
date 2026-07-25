import { z } from "zod";

const booleanString = z
  .enum(["true", "false"])
  .default("true")
  .transform((value) => value === "true");

export const ControlApiConfigSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  CONTROL_API_HOST: z.string().default("0.0.0.0"),
  CONTROL_API_PORT: z.coerce.number().int().positive().default(8000),
  CONTROL_API_DEMO_TOKEN: z.string().min(16),
  OPTIMIZER_URL: z.string().url().default("http://localhost:8100"),
  SHADOW_MODE: booleanString,
});

export const TelemetryConfigSchema = z.object({
  MQTT_URL: z.string().url().default("mqtt://localhost:1883"),
  NATS_URL: z.string().url().default("nats://localhost:4222"),
  TELEMETRY_STALE_AFTER_SECONDS: z.coerce.number().int().positive().default(120),
});

export type ControlApiConfig = z.infer<typeof ControlApiConfigSchema>;
export type TelemetryConfig = z.infer<typeof TelemetryConfigSchema>;
