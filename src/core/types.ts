export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type RiskLevel = "low" | "elevated" | "critical";
export type Capability = "conversation" | "research" | "file.read" | "file.write" | "screen.read" | "screen.interact" | "iot.read" | "iot.control" | "terminal.execute" | "memory.write" | "plugin.trust";
export interface Actor { readonly id: string; readonly kind: "user" | "agent" | "system"; }
export interface ActionRequest { readonly actor: Actor; readonly capability: Capability; readonly resource: string; readonly risk: RiskLevel; readonly userApproved: boolean; }
export interface ProviderDescriptor { readonly id: string; readonly label: string; readonly capabilities: readonly string[]; readonly enabled: boolean; readonly priority: number; }
export interface ProviderRequest { readonly task: string; readonly input: string; readonly metadata?: Readonly<Record<string, string>>; }
export interface ProviderResponse { readonly providerId: string; readonly output: string; readonly usage?: { inputTokens?: number; outputTokens?: number }; }
export interface ProviderAdapter { readonly descriptor: ProviderDescriptor; execute(request: ProviderRequest, signal?: AbortSignal): Promise<ProviderResponse>; }
export interface MemoryRecord { readonly id: string; readonly content: string; readonly source: string; readonly createdAt: number; readonly tags: readonly string[]; readonly confidence: number; readonly version: number; }
