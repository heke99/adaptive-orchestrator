import { ControlApiConfigSchema } from "@adaptive/config";
import { buildApp } from "./app.js";

const config = ControlApiConfigSchema.parse(process.env);
const app = await buildApp({
  demoToken: config.CONTROL_API_DEMO_TOKEN,
  optimizerUrl: config.OPTIMIZER_URL,
  logger: true,
});

await app.listen({ host: config.CONTROL_API_HOST, port: config.CONTROL_API_PORT });
