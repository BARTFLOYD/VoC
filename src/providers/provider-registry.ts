import { NotFoundError, VocError } from "../core/errors.ts";
import type { ProviderAdapter, ProviderDescriptor, ProviderRequest, ProviderResponse } from "../core/types.ts";
export class ProviderRegistry {
  private readonly adapters = new Map<string, ProviderAdapter>();
  register(adapter: ProviderAdapter): void {
    const id = adapter.descriptor.id.trim();
    if (!id) throw new VocError("Provider id must not be empty.", "INVALID_PROVIDER");
    if (this.adapters.has(id)) throw new VocError(`Provider already registered: ${id}`, "DUPLICATE_PROVIDER");
    this.adapters.set(id, adapter);
  }
  unregister(id: string): boolean { return this.adapters.delete(id); }
  list(): readonly ProviderDescriptor[] { return [...this.adapters.values()].map(a => a.descriptor).sort((a,b) => a.priority-b.priority || a.id.localeCompare(b.id)); }
  get(id: string): ProviderAdapter { const adapter = this.adapters.get(id); if (!adapter) throw new NotFoundError(`Provider not found: ${id}`); return adapter; }
  async route(task: string, input: string, preferredId?: string, signal?: AbortSignal, metadata?: Readonly<Record<string, string>>): Promise<ProviderResponse> {
    const candidates = preferredId ? [this.get(preferredId)] : [...this.adapters.values()].filter(a => a.descriptor.enabled && a.descriptor.capabilities.includes(task)).sort((a,b) => a.descriptor.priority-b.descriptor.priority);
    const adapter = candidates.find(a => a.descriptor.enabled && a.descriptor.capabilities.includes(task));
    if (!adapter) throw new NotFoundError(`No enabled provider supports task: ${task}`);
    return adapter.execute({ task, input, ...(metadata ? { metadata } : {}) }, signal);
  }
}
