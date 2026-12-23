import { VocError } from "../core/errors.ts";

export type HealthState = "healthy" | "degraded" | "unavailable";
export interface HealthReport { readonly component: string; readonly state: HealthState; readonly checkedAt: number; readonly detail: string; }
export type HealthCheck = () => Promise<{ state: HealthState; detail: string }>;
export class HealthRegistry {
  private readonly checks = new Map<string, HealthCheck>();
  private readonly now: () => number;
  private readonly timeoutMs: number;
  constructor(now: () => number = Date.now, timeoutMs = 3_000) {
    this.now = now; this.timeoutMs = timeoutMs;
    if (!Number.isInteger(timeoutMs) || timeoutMs < 100) throw new VocError("Health timeout is invalid.", "INVALID_LIMIT");
  }
  register(component: string, check: HealthCheck): void {
    const id = component.trim();
    if (!id || this.checks.has(id)) throw new VocError("Health component id is invalid or duplicated.", "INVALID_COMPONENT");
    this.checks.set(id, check);
  }
  unregister(component: string): boolean { return this.checks.delete(component); }
  async inspect(): Promise<readonly HealthReport[]> {
    return Promise.all([...this.checks.entries()].sort(([a],[b]) => a.localeCompare(b)).map(async ([component, check]) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), this.timeoutMs); });
        const result = await Promise.race([check(), timeout]);
        if (!["healthy", "degraded", "unavailable"].includes(result.state)) throw new Error("invalid health state");
        return Object.freeze({ component, state: result.state, checkedAt: this.now(), detail: result.detail.slice(0, 240) });
      } catch {
        return Object.freeze({ component, state: "unavailable" as const, checkedAt: this.now(), detail: "Health check failed or timed out." });
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    }));
  }
}
