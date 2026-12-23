import { VocError } from "../core/errors.ts";
import type { Actor, Capability, JsonValue } from "../core/types.ts";

export interface ApprovalScope {
  readonly actor: Actor;
  readonly capability: Capability;
  readonly resource: string;
  readonly input: JsonValue;
}
export interface ApprovalGrant { readonly token: string; readonly expiresAt: number; }
interface StoredGrant {
  readonly actorId: string;
  readonly actorKind: Actor["kind"];
  readonly capability: Capability;
  readonly resource: string;
  readonly fingerprint: string;
  readonly expiresAt: number;
}
function canonical(value: JsonValue): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(item => canonical(item)).join(",")}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
}
async function fingerprint(value: JsonValue): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(value)));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/** One-use, short-lived grants bound to actor, capability, resource and exact input. */
export class ApprovalAuthority {
  private readonly grants = new Map<string, StoredGrant>();
  private readonly now: () => number;
  private readonly createToken: () => string;
  private readonly maxGrants: number;
  constructor(now: () => number = Date.now, createToken: () => string = () => crypto.randomUUID(), maxGrants = 1_000) {
    this.now = now; this.createToken = createToken; this.maxGrants = maxGrants;
    if (!Number.isInteger(maxGrants) || maxGrants < 1) throw new VocError("Approval grant capacity is invalid.", "INVALID_LIMIT");
  }
  async issue(scope: ApprovalScope, ownerConfirmed: boolean, ttlMs = 30_000): Promise<ApprovalGrant> {
    if (!ownerConfirmed) throw new VocError("Owner confirmation is required to issue an approval grant.", "OWNER_CONFIRMATION_REQUIRED");
    if (!scope.actor.id.trim() || !scope.resource.trim()) throw new VocError("Approval scope is incomplete.", "INVALID_APPROVAL_SCOPE");
    if (!Number.isInteger(ttlMs) || ttlMs < 1_000 || ttlMs > 120_000) throw new VocError("Approval lifetime is invalid.", "INVALID_APPROVAL_TTL");
    this.purgeExpired();
    if (this.grants.size >= this.maxGrants) throw new VocError("Approval grant capacity reached.", "APPROVAL_CAPACITY");
    const inputFingerprint = await fingerprint(scope.input);
    const token = this.createToken();
    if (!token || this.grants.has(token)) throw new VocError("Approval token collision.", "APPROVAL_TOKEN_COLLISION");
    const expiresAt = this.now() + ttlMs;
    this.grants.set(token, {
      actorId: scope.actor.id, actorKind: scope.actor.kind, capability: scope.capability,
      resource: scope.resource, fingerprint: inputFingerprint, expiresAt
    });
    return Object.freeze({ token, expiresAt });
  }
  async consume(token: string, scope: ApprovalScope): Promise<boolean> {
    const grant = this.grants.get(token);
    if (!grant) return false;
    this.grants.delete(token);
    if (grant.expiresAt <= this.now() || grant.actorId !== scope.actor.id || grant.actorKind !== scope.actor.kind ||
        grant.capability !== scope.capability || grant.resource !== scope.resource) return false;
    return grant.fingerprint === await fingerprint(scope.input);
  }
  get size(): number { return this.grants.size; }
  purgeExpired(): number {
    let removed = 0;
    for (const [token, grant] of this.grants) if (grant.expiresAt <= this.now()) { this.grants.delete(token); removed++; }
    return removed;
  }
}
