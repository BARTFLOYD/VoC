import { VocRuntime } from "./application/voc-runtime.ts";
import { OpenAICompatibleProvider } from "./providers/openai-compatible-provider.ts";
import { WebStorageAdapter } from "./storage/web-storage-adapter.ts";

type HostResponse = { id: string; ok: boolean; value?: unknown; error?: string };
type HostMessage = { id: string; method: string; args?: Record<string, unknown> };
declare global {
  interface Window {
    VocHost?: { postMessage(message: string): void; addEventListener(type: "message", listener: (event: MessageEvent) => void): void; removeEventListener(type: "message", listener: (event: MessageEvent) => void): void };
    VoC?: VocPublicApi;
  }
}
interface ProviderConfig { id: string; label: string; endpoint: string; model: string; priority: number; }
interface VocPublicApi {
  ready: boolean;
  runtime: VocRuntime;
  providers(): ReturnType<VocRuntime["providers"]["list"]>;
  configureProvider(config: ProviderConfig, secret: string): Promise<void>;
  removeProvider(id: string): Promise<void>;
  createConversation(title?: string): string;
  conversations(): ReturnType<VocRuntime["conversations"]["list"]>;
  sendMessage(id: string, content: string, providerId?: string): Promise<unknown>;
  diagnostics(): Promise<unknown>;
  hostStatus(): Promise<unknown>;
  confirmOwnerAction(scope: { capability: string; resource: string; summary: string }): Promise<boolean>;
}
function hostCall<T>(method: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!window.VocHost) return Promise.reject(new Error("Android host bridge is unavailable."));
  const id = crypto.randomUUID();
  return new Promise<T>((resolve, reject) => {
    const listener = (event: MessageEvent) => {
      let response: HostResponse;
      try { response = JSON.parse(String(event.data)) as HostResponse; } catch { return; }
      if (response.id !== id) return;
      window.VocHost?.removeEventListener("message", listener);
      if (response.ok) resolve(response.value as T);
      else reject(new Error(response.error || "Android host request failed."));
    };
    window.VocHost!.addEventListener("message", listener);
    window.VocHost!.postMessage(JSON.stringify({ id, method, args } satisfies HostMessage));
  });
}
const runtime = new VocRuntime({ storage: new WebStorageAdapter(window.localStorage) });
const CONFIG_KEY = "voc:android:provider-configs";
function readConfigs(): ProviderConfig[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CONFIG_KEY) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is ProviderConfig => !!item && typeof item === "object" &&
      typeof item.id === "string" && typeof item.label === "string" && typeof item.endpoint === "string" &&
      typeof item.model === "string" && typeof item.priority === "number");
  } catch { return []; }
}
function persistConfigs(configs: ProviderConfig[]): void { localStorage.setItem(CONFIG_KEY, JSON.stringify(configs)); }
async function hydrateProviders(): Promise<void> {
  for (const config of readConfigs()) {
    try {
      const secret = await hostCall<string>("getProviderSecret", { providerId: config.id });
      runtime.registerProvider(new OpenAICompatibleProvider({ ...config, apiKey: secret }));
    } catch { /* Missing or undecryptable credentials leave this provider unregistered. */ }
  }
}
const api: VocPublicApi = {
  ready: false,
  runtime,
  providers: () => runtime.providers.list(),
  async configureProvider(config, secret) {
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(config.id) || !config.label.trim() || !config.model.trim()) throw new Error("Provider identity and model are required.");
    const candidate = new OpenAICompatibleProvider({ ...config, apiKey: secret || undefined });
    await hostCall("putProviderSecret", { providerId: config.id, secret });
    runtime.providers.unregister(config.id);
    runtime.registerProvider(candidate);
    const configs = readConfigs().filter(item => item.id !== config.id);
    configs.push({ ...config, priority: Number.isFinite(config.priority) ? config.priority : 100 });
    persistConfigs(configs);
  },
  async removeProvider(id) {
    runtime.providers.unregister(id);
    persistConfigs(readConfigs().filter(item => item.id !== id));
    await hostCall("deleteProviderSecret", { providerId: id });
  },
  createConversation(title) { return runtime.createConversation(title).id; },
  conversations: () => runtime.conversations.list(),
  sendMessage: (id, content, providerId) => runtime.sendMessage(id, content, providerId),
  diagnostics: () => runtime.diagnostics(),
  hostStatus: () => hostCall("getRuntimeStatus"),
  confirmOwnerAction: scope => hostCall<boolean>("requestOwnerApproval", scope)
};
window.VoC = api;
void hydrateProviders().then(() => { api.ready = true; window.dispatchEvent(new Event("voc-ready")); });
