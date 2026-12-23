import { VocError } from "../core/errors.ts";

/** Secrets are supplied by the host at runtime; this interface deliberately has no persistence API. */
export interface CredentialProvider {
  get(providerId: string): string | undefined;
}

export class RuntimeCredentialProvider implements CredentialProvider {
  private readonly credentials = new Map<string, string>();
  constructor(entries: Readonly<Record<string, string>> = {}) {
    for (const [id, secret] of Object.entries(entries)) this.set(id, secret);
  }
  set(providerId: string, secret: string): void {
    const id = providerId.trim();
    if (!id || id.length > 128 || !secret.trim()) throw new VocError("Credential id and secret are required.", "INVALID_CREDENTIAL");
    this.credentials.set(id, secret);
  }
  get(providerId: string): string | undefined { return this.credentials.get(providerId); }
  delete(providerId: string): boolean { return this.credentials.delete(providerId); }
  clear(): void { this.credentials.clear(); }
  get size(): number { return this.credentials.size; }
}
