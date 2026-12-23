import { VocError } from "../core/errors.ts";
import type { KeyValueStore } from "./state-repository.ts";

/** Adapter for browser/WebView Storage. Never use it for credentials or other secrets. */
export class WebStorageAdapter implements KeyValueStore {
  private readonly storage: Storage;
  constructor(storage: Storage) {
    this.storage = storage;
    if (!storage || typeof storage.getItem !== "function") throw new VocError("A compatible Storage implementation is required.", "INVALID_STORAGE");
  }
  get(key: string): string | null {
    try { return this.storage.getItem(key); }
    catch { throw new VocError("Persistent storage could not be read.", "STORAGE_READ_FAILED"); }
  }
  set(key: string, value: string): void {
    try { this.storage.setItem(key, value); }
    catch { throw new VocError("Persistent storage could not be written.", "STORAGE_WRITE_FAILED"); }
  }
  delete(key: string): void {
    try { this.storage.removeItem(key); }
    catch { throw new VocError("Persistent storage could not be updated.", "STORAGE_WRITE_FAILED"); }
  }
  keys(): readonly string[] {
    try {
      const result: string[] = [];
      for (let i = 0; i < this.storage.length; i++) {
        const key = this.storage.key(i);
        if (key !== null) result.push(key);
      }
      return result;
    } catch { throw new VocError("Persistent storage keys could not be listed.", "STORAGE_READ_FAILED"); }
  }
}
