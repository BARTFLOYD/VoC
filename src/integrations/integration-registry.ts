import { NotFoundError, VocError } from "../core/errors.ts";
import type { Capability } from "../core/types.ts";

export type IntegrationState = "registered" | "enabled" | "disabled";
export interface IntegrationDescriptor {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly capabilities: readonly Capability[];
  readonly state: IntegrationState;
  readonly trusted: boolean;
}
export class IntegrationRegistry {
  private readonly integrations = new Map<string, IntegrationDescriptor>();
  register(input: Omit<IntegrationDescriptor, "state">): IntegrationDescriptor {
    const id = input.id.trim();
    if (!id || !input.name.trim() || !input.version.trim()) throw new VocError("Integration identity is incomplete.", "INVALID_INTEGRATION");
    if (this.integrations.has(id)) throw new VocError(`Integration already exists: ${id}`, "DUPLICATE_INTEGRATION");
    const item = Object.freeze({ ...input, id, capabilities: Object.freeze([...new Set(input.capabilities)]), state: "registered" as const });
    this.integrations.set(id, item);
    return item;
  }
  enable(id: string): IntegrationDescriptor {
    const old = this.require(id);
    if (!old.trusted) throw new VocError("Untrusted integrations cannot be enabled.", "UNTRUSTED_INTEGRATION");
    const next = Object.freeze({ ...old, state: "enabled" as const });
    this.integrations.set(id, next); return next;
  }
  disable(id: string): IntegrationDescriptor {
    const next = Object.freeze({ ...this.require(id), state: "disabled" as const });
    this.integrations.set(id, next); return next;
  }
  remove(id: string): boolean { return this.integrations.delete(id); }
  get(id: string): IntegrationDescriptor { return this.require(id); }
  list(): readonly IntegrationDescriptor[] { return [...this.integrations.values()].sort((a,b) => a.id.localeCompare(b.id)); }
  private require(id: string): IntegrationDescriptor { const item = this.integrations.get(id); if (!item) throw new NotFoundError(`Integration not found: ${id}`); return item; }
}
