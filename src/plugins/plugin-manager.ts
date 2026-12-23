import { VocError } from "../core/errors.ts";
import type { Capability } from "../core/types.ts";
import { IntegrationRegistry, type IntegrationDescriptor } from "../integrations/integration-registry.ts";

export interface PluginManifest {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly capabilities: readonly Capability[];
  readonly allowedTools: readonly string[];
  readonly sha256: string;
  readonly dependencies?: readonly string[];
}
interface InstalledPlugin { readonly manifest: PluginManifest; readonly source: string; }
export interface PluginExecutor {
  execute(pluginId: string, source: string, invokeTool: (toolId: string, resource: string, input: unknown) => Promise<unknown>, signal?: AbortSignal): Promise<unknown>;
}
export type PluginToolDispatcher = (pluginId: string, toolId: string, resource: string, input: unknown, allowedTools: readonly string[]) => Promise<unknown>;
const CAPABILITIES = new Set<Capability>(["conversation","research","file.read","file.write","screen.read","screen.interact","iot.read","iot.control","terminal.execute","memory.write","plugin.trust"]);

async function sha256(source: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
}

/** Owner-pinned plugin lifecycle; installation never implies trust or execution permission. */
export class PluginManager {
  private readonly registry: IntegrationRegistry;
  private readonly sandbox: PluginExecutor;
  private readonly dispatch: PluginToolDispatcher;
  private readonly installed = new Map<string, InstalledPlugin>();

  constructor(registry: IntegrationRegistry, sandbox: PluginExecutor, dispatch: PluginToolDispatcher) {
    this.registry = registry; this.sandbox = sandbox; this.dispatch = dispatch;
  }
  async install(manifest: PluginManifest, source: string): Promise<IntegrationDescriptor> {
    const id = manifest.id.trim();
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(id) || !manifest.name.trim() || !manifest.version.trim()) {
      throw new VocError("Plugin identity is invalid.", "INVALID_PLUGIN_MANIFEST");
    }
    if (manifest.dependencies?.length) throw new VocError("External plugin dependencies are not supported; bundle and pin the complete source.", "PLUGIN_DEPENDENCIES_UNSUPPORTED");
    if (new TextEncoder().encode(source).byteLength > 256_000) throw new VocError("Plugin source exceeds the size limit.", "INVALID_PLUGIN_SOURCE");
    if (!Array.isArray(manifest.capabilities) || manifest.capabilities.some(item => !CAPABILITIES.has(item))) {
      throw new VocError("Plugin declares an unsupported capability.", "INVALID_PLUGIN_CAPABILITY");
    }
    if (!Array.isArray(manifest.allowedTools) || manifest.allowedTools.length > 64 ||
        manifest.allowedTools.some(item => typeof item !== "string" || !/^[A-Za-z0-9._-]{1,100}$/.test(item))) {
      throw new VocError("Plugin tool allowlist is invalid.", "INVALID_PLUGIN_ALLOWLIST");
    }
    const actual = await sha256(source);
    if (!/^[a-f0-9]{64}$/.test(manifest.sha256) || actual !== manifest.sha256.toLowerCase()) {
      throw new VocError("Plugin source digest does not match its manifest.", "PLUGIN_DIGEST_MISMATCH");
    }
    if (this.installed.has(id)) throw new VocError(`Plugin already installed: ${id}`, "DUPLICATE_PLUGIN");
    const normalized: PluginManifest = Object.freeze({
      ...manifest, id, sha256: actual,
      capabilities: Object.freeze([...new Set(manifest.capabilities)]),
      allowedTools: Object.freeze([...new Set(manifest.allowedTools)])
    });
    const descriptor = this.registry.register({
      id, name: normalized.name, version: normalized.version,
      capabilities: normalized.capabilities, trusted: false
    });
    this.installed.set(id, { manifest: normalized, source });
    return descriptor;
  }
  get(id: string): PluginManifest {
    const plugin = this.installed.get(id);
    if (!plugin) throw new VocError(`Plugin not found: ${id}`, "PLUGIN_NOT_FOUND");
    return plugin.manifest;
  }
  trust(id: string, ownerConfirmed: boolean): IntegrationDescriptor {
    if (!ownerConfirmed) throw new VocError("Owner confirmation is required to trust a plugin.", "OWNER_CONFIRMATION_REQUIRED");
    const plugin = this.installed.get(id);
    if (!plugin) throw new VocError(`Plugin not found: ${id}`, "PLUGIN_NOT_FOUND");
    const current = this.registry.get(id);
    if (current.state === "enabled") throw new VocError("Disable a plugin before changing its trust state.", "PLUGIN_STATE_INVALID");
    this.registry.remove(id);
    return this.registry.register({
      id, name: plugin.manifest.name, version: plugin.manifest.version,
      capabilities: plugin.manifest.capabilities, trusted: true
    });
  }
  enable(id: string): IntegrationDescriptor { return this.registry.enable(id); }
  disable(id: string): IntegrationDescriptor { return this.registry.disable(id); }
  execute(id: string, signal?: AbortSignal): Promise<unknown> {
    const descriptor = this.registry.get(id);
    if (descriptor.state !== "enabled" || !descriptor.trusted) {
      return Promise.reject(new VocError("Only trusted, enabled plugins may execute.", "PLUGIN_NOT_ENABLED"));
    }
    const plugin = this.installed.get(id);
    if (!plugin) return Promise.reject(new VocError(`Plugin not found: ${id}`, "PLUGIN_NOT_FOUND"));
    return this.sandbox.execute(id, plugin.source, (toolId, resource, input) => {
      if (!plugin.manifest.allowedTools.includes(toolId)) {
        throw new VocError("Plugin requested a tool outside its manifest allowlist.", "PLUGIN_TOOL_NOT_ALLOWED");
      }
      return this.dispatch(id, toolId, resource, input, plugin.manifest.allowedTools);
    }, signal);
  }
  remove(id: string): boolean { this.installed.delete(id); return this.registry.remove(id); }
  list(): readonly IntegrationDescriptor[] { return this.registry.list(); }
}
