import { VocError } from "../core/errors.ts";
import type { Actor, Capability, RiskLevel } from "../core/types.ts";

export interface AuditEntry {
  readonly id: string;
  readonly at: number;
  readonly actorId: string;
  readonly actorKind: Actor["kind"];
  readonly capability: Capability;
  readonly resource: string;
  readonly risk: RiskLevel;
  readonly decision: "allow" | "deny" | "error";
  readonly reasonCode: string;
}

export class AuditLog {
  private readonly entries: AuditEntry[] = [];
  private readonly capacity: number;
  private readonly now: () => number;
  private readonly createId: () => string;
  constructor(capacity = 10_000, now: () => number = Date.now, createId: () => string = () => crypto.randomUUID()) {
    this.capacity = capacity; this.now = now; this.createId = createId;
    if (!Number.isInteger(capacity) || capacity < 1) throw new VocError("Audit capacity must be positive.", "INVALID_LIMIT");
  }
  append(input: Omit<AuditEntry, "id" | "at">): AuditEntry {
    if (!input.actorId.trim() || !input.resource.trim() || !input.reasonCode.trim()) throw new VocError("Audit metadata is incomplete.", "INVALID_AUDIT_ENTRY");
    const entry = Object.freeze({ ...input, id: this.createId(), at: this.now() });
    this.entries.push(entry);
    if (this.entries.length > this.capacity) this.entries.splice(0, this.entries.length - this.capacity);
    return entry;
  }
  list(limit?: number): readonly AuditEntry[] {
    const boundedLimit = limit ?? Math.min(100, this.capacity);
    if (!Number.isInteger(boundedLimit) || boundedLimit < 1 || boundedLimit > this.capacity) throw new VocError("Audit limit is invalid.", "INVALID_LIMIT");
    return this.entries.slice(-boundedLimit).reverse();
  }
  get size(): number { return this.entries.length; }
  clear(): void { this.entries.length = 0; }
}
