import type { ActionRequest, Capability } from "../core/types.ts";
import { PolicyDeniedError } from "../core/errors.ts";
const PRIVILEGED = new Set<Capability>(["file.write", "screen.interact", "iot.control", "terminal.execute", "memory.write", "plugin.trust"]);
export class PolicyEngine {
  evaluate(request: ActionRequest): { allowed: boolean; reason: string } {
    if (!request.actor.id.trim() || !request.resource.trim()) return { allowed: false, reason: "Actor and resource are required." };
    if (PRIVILEGED.has(request.capability) && !request.userApproved) return { allowed: false, reason: "Explicit user approval is required for this capability." };
    if (request.risk === "critical" && !request.userApproved) return { allowed: false, reason: "Critical-risk actions require explicit user approval." };
    return { allowed: true, reason: "Policy requirements satisfied." };
  }
  assertAllowed(request: ActionRequest): void { const result = this.evaluate(request); if (!result.allowed) throw new PolicyDeniedError(result.reason); }
}
