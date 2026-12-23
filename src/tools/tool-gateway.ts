import { NotFoundError, VocError } from "../core/errors.ts";
import type { ActionRequest, Capability, JsonValue, RiskLevel } from "../core/types.ts";
import { PolicyEngine } from "../security/policy-engine.ts";
import { AuditLog } from "../security/audit-log.ts";
import { ApprovalAuthority, type ApprovalGrant, type ApprovalScope } from "../security/approval-authority.ts";

export interface ToolDescriptor {
  readonly id: string;
  readonly description: string;
  readonly capability: Capability;
  readonly risk: RiskLevel;
  readonly timeoutMs?: number;
}
export type ToolHandler = (input: JsonValue, signal: AbortSignal) => Promise<JsonValue>;
export interface ToolInvocation {
  readonly actor: ActionRequest["actor"];
  readonly toolId: string;
  readonly resource: string;
  readonly input: JsonValue;
  readonly approvalToken?: string;
}

export class ToolGateway {
  private readonly tools = new Map<string, { descriptor: ToolDescriptor; handler: ToolHandler }>();
  private readonly policy: PolicyEngine;
  private readonly audit: AuditLog;
  private readonly approvals: ApprovalAuthority;
  constructor(policy = new PolicyEngine(), audit = new AuditLog(), approvals = new ApprovalAuthority()) {
    this.policy = policy; this.audit = audit; this.approvals = approvals;
  }
  register(descriptor: ToolDescriptor, handler: ToolHandler): void {
    if (!descriptor.id.trim() || !descriptor.description.trim()) throw new VocError("Tool descriptor is incomplete.", "INVALID_TOOL");
    if (this.tools.has(descriptor.id)) throw new VocError(`Tool already registered: ${descriptor.id}`, "DUPLICATE_TOOL");
    const timeoutMs = descriptor.timeoutMs ?? 30_000;
    if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 300_000) throw new VocError("Tool timeout is invalid.", "INVALID_LIMIT");
    this.tools.set(descriptor.id, { descriptor: Object.freeze({ ...descriptor, timeoutMs }), handler });
  }
  list(): readonly ToolDescriptor[] { return [...this.tools.values()].map(item => item.descriptor).sort((a,b) => a.id.localeCompare(b.id)); }
  issueApproval(scope: ApprovalScope, ownerConfirmed: boolean): Promise<ApprovalGrant> {
    return this.approvals.issue(scope, ownerConfirmed);
  }
  async invoke(request: ToolInvocation, signal?: AbortSignal): Promise<JsonValue> {
    const tool = this.tools.get(request.toolId);
    if (!tool) throw new NotFoundError(`Tool not found: ${request.toolId}`);
    const approved = request.approvalToken
      ? await this.approvals.consume(request.approvalToken, {
          actor: request.actor, capability: tool.descriptor.capability, resource: request.resource, input: request.input
        })
      : false;
    const action: ActionRequest = {
      actor: request.actor, capability: tool.descriptor.capability, resource: request.resource,
      risk: tool.descriptor.risk, userApproved: approved
    };
    const decision = this.policy.evaluate(action);
    this.audit.append({
      actorId: request.actor.id, actorKind: request.actor.kind, capability: action.capability,
      resource: action.resource, risk: action.risk, decision: decision.allowed ? "allow" : "deny",
      reasonCode: decision.allowed ? "POLICY_ALLOWED" : "POLICY_DENIED"
    });
    if (!decision.allowed) throw new VocError(decision.reason, "POLICY_DENIED");
    if (signal?.aborted) throw new VocError("Tool invocation cancelled.", "TOOL_CANCELLED");

    const controller = new AbortController();
    const relay = () => controller.abort(signal?.reason);
    let rejectAbort: ((reason: unknown) => void) | undefined;
    const abortPromise = new Promise<never>((_, reject) => { rejectAbort = reject; });
    const onAbort = () => rejectAbort?.(new VocError("Tool invocation cancelled.", "TOOL_CANCELLED"));
    signal?.addEventListener("abort", relay, { once: true });
    signal?.addEventListener("abort", onAbort, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new VocError("Tool execution timed out.", "TOOL_TIMEOUT")); }, tool.descriptor.timeoutMs);
      });
      if (signal?.aborted) onAbort();
      return await Promise.race([tool.handler(request.input, controller.signal), timeout, abortPromise]);
    } catch (error) {
      if (signal?.aborted) throw new VocError("Tool invocation cancelled.", "TOOL_CANCELLED");
      if (error instanceof VocError && (error.code === "TOOL_TIMEOUT" || error.code === "TOOL_CANCELLED")) throw error;
      this.audit.append({
        actorId: request.actor.id, actorKind: request.actor.kind, capability: action.capability,
        resource: action.resource, risk: action.risk, decision: "error", reasonCode: "TOOL_EXECUTION_FAILED"
      });
      throw new VocError("Tool execution failed.", "TOOL_EXECUTION_FAILED");
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener("abort", relay);
      signal?.removeEventListener("abort", onAbort);
    }
  }
  get auditLog(): AuditLog { return this.audit; }
}
