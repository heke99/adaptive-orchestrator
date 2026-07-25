import { describe, expect, it } from "vitest";
import { adapterKinds, createMockAdapter } from "./index.js";

const ids = {
  tenantId: "00000000-0000-4000-8000-000000000001",
  siteId: "00000000-0000-4000-8000-000000000101",
  assetId: "00000000-0000-4000-8000-000000000201",
};

describe("industrial adapter contracts", () => {
  it.each(adapterKinds)("%s mock maps telemetry into the canonical model", async (kind) => {
    const adapter = createMockAdapter(kind, ids);
    await adapter.connect();
    const telemetry = await adapter.mapTelemetry({
      externalId: "external-1",
      occurredAt: "2026-07-25T12:00:00.000Z",
      payload: { sequence: 1, soc: 0.62, power_kw: 12 },
    });
    expect(telemetry[0]).toMatchObject({
      tenant_id: ids.tenantId,
      site_id: ids.siteId,
      asset_id: ids.assetId,
    });
  });

  it("never sends non-shadow commands from an MVP adapter", async () => {
    const adapter = createMockAdapter("vda5050", ids);
    await adapter.connect();
    const result = await adapter.dispatch({
      commandId: "command-1",
      assetExternalId: "AGV-01",
      commandType: "instantAction",
      payload: {},
      expiresAt: "2026-07-25T12:05:00.000Z",
      shadowMode: false,
    });
    expect(result).toMatchObject({ accepted: false, status: "rejected" });
  });
});
