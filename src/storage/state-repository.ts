import { VocError } from "../core/errors.ts";

export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  delete(key: string): void;
  keys(): readonly string[];
}
export interface StateEnvelope<T> { readonly schemaVersion: 1; readonly writtenAt: number; readonly value: T; }

export class MemoryKeyValueStore implements KeyValueStore {
  private readonly values = new Map<string, string>();
  get(key: string): string | null { return this.values.get(key) ?? null; }
  set(key: string, value: string): void { this.values.set(key, value); }
  delete(key: string): void { this.values.delete(key); }
  keys(): readonly string[] { return [...this.values.keys()]; }
}

export class StateRepository {
  private readonly prefix: string;
  private readonly store: KeyValueStore;
  private readonly maxEntryBytes: number;
  private readonly now: () => number;
  constructor(store: KeyValueStore, namespace: string, maxEntryBytes = 1_000_000, now: () => number = Date.now) {
    this.store = store; this.maxEntryBytes = maxEntryBytes; this.now = now;
    const clean = namespace.trim();
    if (!clean || clean.includes(":")) throw new VocError("State namespace must be non-empty and cannot contain colons.", "INVALID_NAMESPACE");
    if (!Number.isInteger(maxEntryBytes) || maxEntryBytes < 256) throw new VocError("State entry limit is invalid.", "INVALID_LIMIT");
    this.prefix = `voc:${clean}:`;
  }
  get<T>(key: string): T | undefined {
    const raw = this.store.get(this.key(key));
    if (raw === null) return undefined;
    let envelope: unknown;
    try { envelope = JSON.parse(raw); } catch { throw new VocError("Stored state is malformed JSON.", "CORRUPT_STATE"); }
    if (!envelope || typeof envelope !== "object") throw new VocError("Stored state envelope is invalid.", "CORRUPT_STATE");
    const candidate = envelope as Record<string, unknown>;
    if (candidate.schemaVersion !== 1 || typeof candidate.writtenAt !== "number" || !("value" in candidate)) throw new VocError("Stored state schema is unsupported.", "UNSUPPORTED_STATE_SCHEMA");
    return candidate.value as T;
  }
  set<T>(key: string, value: T): void {
    let raw: string;
    try {
      const serialized = JSON.stringify({ schemaVersion: 1, writtenAt: this.now(), value } satisfies StateEnvelope<T>);
      if (typeof serialized !== "string") throw new Error("empty serialization");
      raw = serialized;
    } catch { throw new VocError("State value cannot be serialized.", "UNSERIALIZABLE_STATE"); }
    if (new TextEncoder().encode(raw).byteLength > this.maxEntryBytes) throw new VocError("State entry exceeds the configured limit.", "STATE_TOO_LARGE");
    this.store.set(this.key(key), raw);
  }
  delete(key: string): void { this.store.delete(this.key(key)); }
  listKeys(): readonly string[] { return this.store.keys().filter(key => key.startsWith(this.prefix)).map(key => key.slice(this.prefix.length)).sort(); }
  clear(): void { for (const key of this.listKeys()) this.store.delete(this.key(key)); }
  private key(key: string): string {
    const clean = key.trim();
    if (!clean || clean.length > 160 || clean.includes(":")) throw new VocError("State key is invalid.", "INVALID_STATE_KEY");
    return this.prefix + clean;
  }
}
