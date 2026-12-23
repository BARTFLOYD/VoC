import { VocError } from "../core/errors.ts";
import type { MemoryRecord } from "../core/types.ts";
import { MemoryStore } from "./memory-store.ts";

export class MemoryLifecycle {
  private readonly store: MemoryStore;
  private readonly now: () => number;
  constructor(store: MemoryStore, now: () => number = Date.now) { this.store = store; this.now = now; }
  expireOlderThan(maxAgeMs: number): number {
    if (!Number.isFinite(maxAgeMs) || maxAgeMs < 0) throw new VocError("Memory retention age is invalid.", "INVALID_RETENTION");
    const cutoff = this.now() - maxAgeMs;
    let removed = 0;
    for (const record of this.store.all()) {
      if (record.createdAt < cutoff && this.store.delete(record.id)) removed++;
    }
    return removed;
  }
  removeBySource(source: string): number {
    const target = source.trim();
    if (!target) throw new VocError("Memory source is required.", "INVALID_SOURCE");
    let removed = 0;
    for (const record of this.store.all()) if (record.source === target && this.store.delete(record.id)) removed++;
    return removed;
  }
  exportSnapshot(): readonly MemoryRecord[] { return Object.freeze([...this.store.all()]); }
}
