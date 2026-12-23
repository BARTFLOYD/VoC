import type { ProviderAdapter } from "../core/types.ts";
import { VocError } from "../core/errors.ts";
import { ConversationService, type ConversationServiceOptions, type ConversationSnapshot } from "../conversation/conversation-service.ts";
import { ProviderRegistry } from "../providers/provider-registry.ts";
import { MemoryStore } from "../memory/memory-store.ts";
import { MemoryLifecycle } from "../memory/memory-lifecycle.ts";
import { MemoryKeyValueStore, StateRepository, type KeyValueStore } from "../storage/state-repository.ts";
import { ConversationPersistence } from "../storage/conversation-persistence.ts";
import { ToolGateway } from "../tools/tool-gateway.ts";
import { AgentRegistry } from "../agents/agent-registry.ts";
import { IntegrationRegistry } from "../integrations/integration-registry.ts";
import { WorkloadScheduler } from "../runtime/workload-scheduler.ts";
import { WorkflowEngine } from "../workflows/workflow-engine.ts";
import { HealthRegistry } from "../observability/health-registry.ts";

export interface VocRuntimeOptions {
  readonly providers?: readonly ProviderAdapter[];
  readonly storage?: KeyValueStore;
  readonly conversation?: ConversationServiceOptions;
  readonly memoryLimit?: number;
  readonly schedulerConcurrency?: number;
}
export interface RuntimeDiagnostics {
  readonly providerCount: number;
  readonly conversationCount: number;
  readonly memoryCount: number;
  readonly integrationCount: number;
  readonly agentCount: number;
  readonly health: Awaited<ReturnType<HealthRegistry["inspect"]>>;
}

/** Composition root for the executable TypeScript application services. */
export class VocRuntime {
  readonly providers: ProviderRegistry;
  readonly conversations: ConversationService;
  readonly memory: MemoryStore;
  readonly memoryLifecycle: MemoryLifecycle;
  readonly state: StateRepository;
  readonly conversationPersistence: ConversationPersistence;
  readonly tools: ToolGateway;
  readonly agents: AgentRegistry;
  readonly integrations: IntegrationRegistry;
  readonly scheduler: WorkloadScheduler;
  readonly workflows: WorkflowEngine;
  readonly health: HealthRegistry;

  constructor(options: VocRuntimeOptions = {}) {
    this.providers = new ProviderRegistry();
    for (const adapter of options.providers ?? []) this.providers.register(adapter);
    this.conversations = new ConversationService(this.providers, options.conversation);
    this.memory = new MemoryStore(options.memoryLimit ?? 2_000);
    this.memoryLifecycle = new MemoryLifecycle(this.memory);
    this.state = new StateRepository(options.storage ?? new MemoryKeyValueStore(), "runtime");
    this.conversationPersistence = new ConversationPersistence(this.conversations, this.state);
    this.tools = new ToolGateway();
    this.agents = new AgentRegistry();
    this.integrations = new IntegrationRegistry();
    this.scheduler = new WorkloadScheduler(options.schedulerConcurrency ?? 2, 100);
    this.workflows = new WorkflowEngine(this.tools, this.scheduler);
    this.health = new HealthRegistry();
    this.health.register("providers", async () => ({
      state: this.providers.list().some(item => item.enabled) ? "healthy" : "degraded",
      detail: `${this.providers.list().length} provider(s) registered.`
    }));
    this.health.register("conversation-state", async () => ({
      state: "healthy",
      detail: `${this.conversations.list().length} conversation(s) loaded.`
    }));
    this.conversationPersistence.restore();
  }

  registerProvider(adapter: ProviderAdapter): void { this.providers.register(adapter); }
  createConversation(title?: string): ConversationSnapshot {
    const conversation = this.conversations.create(title);
    this.conversationPersistence.save();
    return conversation;
  }
  async sendMessage(id: string, content: string, providerId?: string, signal?: AbortSignal): Promise<ConversationSnapshot> {
    try {
      const result = await this.conversations.send(id, content, providerId, signal);
      this.conversationPersistence.save();
      return result;
    } catch (error) {
      // Persist the user's message even when the remote provider fails.
      this.conversationPersistence.save();
      throw error;
    }
  }
  deleteConversation(id: string): boolean {
    const deleted = this.conversations.delete(id);
    if (deleted) this.conversationPersistence.save();
    return deleted;
  }
  async diagnostics(): Promise<RuntimeDiagnostics> {
    return Object.freeze({
      providerCount: this.providers.list().length,
      conversationCount: this.conversations.list().length,
      memoryCount: this.memory.size,
      integrationCount: this.integrations.list().length,
      agentCount: this.agents.list().length,
      health: await this.health.inspect()
    });
  }
}
