import type { MemoryRecord } from "../core/types.ts";
import { VocError } from "../core/errors.ts";
export class MemoryStore {
  private readonly records = new Map<string, MemoryRecord>();
  private readonly maxRecords: number;
  constructor(maxRecords = 2_000) { this.maxRecords = maxRecords; if (!Number.isInteger(maxRecords) || maxRecords < 1) throw new VocError("maxRecords must be a positive integer.", "INVALID_LIMIT"); }
  put(record: MemoryRecord): void {
    if (!record.id.trim() || !record.source.trim() || !record.content.trim()) throw new VocError("Memory id, source and content are required.", "INVALID_MEMORY");
    if (!Number.isFinite(record.confidence) || record.confidence < 0 || record.confidence > 1) throw new VocError("Confidence must be between 0 and 1.", "INVALID_MEMORY");
    const previous = this.records.get(record.id);
    if (previous && record.version <= previous.version) throw new VocError("Memory version must increase monotonically.", "STALE_MEMORY_VERSION");
    if (!previous && this.records.size >= this.maxRecords) throw new VocError("Memory capacity reached.", "MEMORY_CAPACITY");
    this.records.set(record.id, Object.freeze({ ...record, tags: Object.freeze([...record.tags]) }));
  }
  get(id: string): MemoryRecord | undefined { return this.records.get(id); }
  all(): readonly MemoryRecord[] { return [...this.records.values()]; }
  search(query: string, limit = 20): readonly MemoryRecord[] {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new VocError("limit must be an integer from 1 to 100.", "INVALID_LIMIT");
    const terms = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return [...this.records.values()].filter(r => terms.length === 0 || terms.some(t => r.content.toLocaleLowerCase().includes(t) || r.tags.some(tag => tag.toLocaleLowerCase().includes(t)))).sort((a,b) => b.confidence-a.confidence || b.createdAt-a.createdAt).slice(0, limit);
  }
  delete(id: string): boolean { return this.records.delete(id); }
  get size(): number { return this.records.size; }
}
