import type { CommandRequest } from "@adaptive/contracts";
import type { AdapterCommandResult, IndustrialAdapter } from "@adaptive/integration-adapters";
import { evaluateCommand, type SafetyContext } from "@adaptive/policy-model";

export interface QueuedCommand {
  command: CommandRequest;
  receivedAt: string;
}

export interface EdgeAudit {
  commandId: string;
  decision: "shadow_dispatched" | "rejected";
  reasons: string[];
  occurredAt: string;
}

export class EdgeRuntime {
  private readonly seen = new Set<string>();
  readonly audit: EdgeAudit[] = [];

  constructor(
    private readonly adapters: ReadonlyMap<string, IndustrialAdapter>,
    private readonly safetyContext: (command: CommandRequest) => Promise<SafetyContext>,
  ) {}

  async execute(item: QueuedCommand): Promise<AdapterCommandResult> {
    const commandId = item.command.idempotency_key;
    if (this.seen.has(commandId)) {
      return {
        commandId,
        accepted: false,
        status: "rejected",
        externalReference: null,
        detail: "duplicate_command",
      };
    }
    const context = await this.safetyContext(item.command);
    const decision = evaluateCommand(item.command, context);
    this.seen.add(commandId);
    this.audit.push({
      commandId,
      decision: decision.allowed ? "shadow_dispatched" : "rejected",
      reasons: decision.reasons,
      occurredAt: new Date().toISOString(),
    });
    if (!decision.allowed) {
      return {
        commandId,
        accepted: false,
        status: "rejected",
        externalReference: null,
        detail: decision.reasons.join(","),
      };
    }
    const adapter = this.adapters.get(item.command.asset_id);
    if (!adapter) {
      return {
        commandId,
        accepted: false,
        status: "rejected",
        externalReference: null,
        detail: "adapter_not_found",
      };
    }
    return adapter.dispatch({
      commandId,
      assetExternalId: item.command.asset_id,
      commandType: item.command.command_type,
      payload: item.command.payload,
      expiresAt: item.command.valid_until,
      shadowMode: true,
    });
  }
}
