import type { ProviderAdapter, Capability, JsonValue } from "../core/types.ts";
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
import { PluginManager, type PluginManifest } from "../plugins/plugin-manager.ts";
import { PluginSandbox } from "../plugins/plugin-sandbox.ts";
import type { ApprovalScope } from "../security/approval-authority.ts";

export interface OwnerApprovalRequest { readonly capability: Capability; readonly resource: string; readonly summary: string; }
export type OwnerApprovalCallback = (request: OwnerApprovalRequest) => Promise<boolean>;
export interface VocRuntimeOptions {
  readonly providers?: readonly ProviderAdapter[];
  readonly storage?: KeyValueStore;
  readonly conversation?: ConversationServiceOptions;
  readonly memoryLimit?: number;
  readonly schedulerConcurrency?: number;
  readonly ownerApproval?: OwnerApprovalCallback;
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
  readonly plugins: PluginManager;
  readonly scheduler: WorkloadScheduler;
  readonly workflows: WorkflowEngine;
  readonly health: HealthRegistry;
  private readonly ownerApproval?: OwnerApprovalCallback;

  constructor(options: VocRuntimeOptions = {}) {
    this.ownerApproval = options.ownerApproval;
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
    this.plugins = new PluginManager(this.integrations, new PluginSandbox(),
      (pluginId, toolId, resource, input, manifest) => this.invokePluginTool(pluginId, toolId, resource, input, manifest));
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
    this.health.register("plugins", async () => ({
      state: "healthy",
      detail: `${this.plugins.list().length} plugin(s) registered.`
    }));
    this.conversationPersistence.restore();
  }

  registerProvider(adapter: ProviderAdapter): void { this.providers.register(adapter); }
  async trustPlugin(id: string): Promise<void> {
    const manifest = this.plugins.get(id);
    const confirmed = await this.ownerApproval?.({
      capability: "plugin.trust", resource: `plugin:${id}`,
      summary: `Trust plugin ${id}; SHA-256 ${manifest.sha256}`
    }) ?? false;
    this.plugins.trust(id, confirmed);
  }
  enablePlugin(id: string): void { this.plugins.enable(id); }
  disablePlugin(id: string): void { this.plugins.disable(id); }
  runPlugin(id: string, signal?: AbortSignal): Promise<unknown> { return this.plugins.execute(id, signal); }

  private async invokePluginTool(pluginId: string, toolId: string, resource: string, input: unknown, manifest: PluginManifest): Promise<JsonValue> {
    if (!manifest.allowedTools.includes(toolId)) throw new VocError("Plugin tool is not in its manifest allowlist.", "PLUGIN_TOOL_NOT_ALLOWED");
    const descriptor = this.tools.list().find(item => item.id === toolId);
    if (!descriptor) throw new VocError(`Tool not found: ${toolId}`, "NOT_FOUND");
    if (!manifest.capabilities.includes(descriptor.capability)) throw new VocError("Plugin tool capability is not declared in its manifest.", "PLUGIN_CAPABILITY_NOT_DECLARED");
    const safeInput = JSON.parse(JSON.stringify(input ?? null)) as JsonValue;
    const actor = { id: `plugin:${pluginId}`, kind: "agent" as const };
    const scope: ApprovalScope = { actor, capability: descriptor.capability, resource, input: safeInput };
    const invocation = { actor, toolId, resource, input: safeInput };
    try { return await this.tools.invoke(invocation); }
    catch (error) {
      if (!(error instanceof VocError) || error.code !== "POLICY_DENIED") throw error;
      const confirmed = await this.ownerApproval?.({
        capability: descriptor.capability, resource,
        summary: `Plugin ${pluginId} requests tool ${toolId} (${descriptor.risk} risk).`
      }) ?? false;
      if (!confirmed) throw new VocError("Owner denied the plugin tool request.", "OWNER_APPROVAL_DENIED");
      const grant = await this.tools.issueApproval(scope, true);
      return this.tools.invoke({ ...invocation, approvalToken: grant.token });
    }
  }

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
