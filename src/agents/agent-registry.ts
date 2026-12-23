import { NotFoundError, VocError } from "../core/errors.ts";

export type AgentState = "created" | "active" | "paused" | "stopped";
export interface AgentDescriptor {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly allowedTools: readonly string[];
  readonly state: AgentState;
}
export interface AgentContext {
  readonly agentId: string;
  readonly values: ReadonlyMap<string, unknown>;
}
export class AgentRegistry {
  private readonly agents = new Map<string, AgentDescriptor>();
  private readonly contexts = new Map<string, Map<string, unknown>>();
  register(input: Omit<AgentDescriptor, "state">): AgentDescriptor {
    const id = input.id.trim();
    if (!id || !input.name.trim() || !input.role.trim()) throw new VocError("Agent identity is incomplete.", "INVALID_AGENT");
    if (this.agents.has(id)) throw new VocError(`Agent already exists: ${id}`, "DUPLICATE_AGENT");
    const item = Object.freeze({ ...input, id, allowedTools: Object.freeze([...new Set(input.allowedTools)]), state: "created" as const });
    this.agents.set(id, item); this.contexts.set(id, new Map()); return item;
  }
  activate(id: string): AgentDescriptor { return this.update(id, "active"); }
  pause(id: string): AgentDescriptor { return this.update(id, "paused"); }
  stop(id: string): AgentDescriptor { const item = this.update(id, "stopped"); this.contexts.get(id)?.clear(); return item; }
  get(id: string): AgentDescriptor { return this.require(id); }
  list(): readonly AgentDescriptor[] { return [...this.agents.values()].sort((a,b) => a.id.localeCompare(b.id)); }
  canUseTool(agentId: string, toolId: string): boolean {
    const agent = this.require(agentId);
    return agent.state === "active" && agent.allowedTools.includes(toolId);
  }
  setContext(agentId: string, key: string, value: unknown): void {
    const agent = this.require(agentId);
    if (agent.state !== "active") throw new VocError("Only active agents can mutate context.", "AGENT_NOT_ACTIVE");
    if (!key.trim() || key.length > 128) throw new VocError("Agent context key is invalid.", "INVALID_CONTEXT_KEY");
    this.contexts.get(agentId)!.set(key, value);
  }
  getContext(agentId: string): AgentContext {
    this.require(agentId);
    return Object.freeze({ agentId, values: new Map(this.contexts.get(agentId)!) });
  }
  remove(id: string): boolean { this.contexts.get(id)?.clear(); this.contexts.delete(id); return this.agents.delete(id); }
  private update(id: string, state: AgentState): AgentDescriptor {
    const old = this.require(id);
    if (old.state === "stopped" && state !== "stopped") throw new VocError("Stopped agents cannot be restarted.", "INVALID_AGENT_TRANSITION");
    const next = Object.freeze({ ...old, state }); this.agents.set(id, next); return next;
  }
  private require(id: string): AgentDescriptor { const item = this.agents.get(id); if (!item) throw new NotFoundError(`Agent not found: ${id}`); return item; }
}
