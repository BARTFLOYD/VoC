import { VocError } from "../core/errors.ts";

export type PluginToolInvoker = (toolId: string, resource: string, input: unknown) => Promise<unknown>;
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_SOURCE_BYTES = 256_000;
const MAX_MESSAGE_BYTES = 128_000;

/** Opaque-origin iframe + network-disabled worker; no DOM or native bridge is exposed. */
export class PluginSandbox {
  private readonly timeoutMs: number;
  constructor(timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 60_000) {
      throw new VocError("Plugin sandbox timeout is invalid.", "INVALID_PLUGIN_TIMEOUT");
    }
    this.timeoutMs = timeoutMs;
  }

  execute(pluginId: string, source: string, invokeTool: PluginToolInvoker, signal?: AbortSignal): Promise<unknown> {
    if (typeof document === "undefined" || !document.body) {
      return Promise.reject(new VocError("Plugin execution requires a browser document.", "PLUGIN_HOST_UNAVAILABLE"));
    }
    if (!pluginId.trim() || new TextEncoder().encode(source).byteLength > MAX_SOURCE_BYTES) {
      return Promise.reject(new VocError("Plugin source is invalid or exceeds the size limit.", "INVALID_PLUGIN_SOURCE"));
    }
    if (signal?.aborted) return Promise.reject(new VocError("Plugin execution was cancelled.", "PLUGIN_CANCELLED"));

    const frame = document.createElement("iframe");
    frame.title = `Isolated plugin runtime: ${pluginId}`;
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.tabIndex = -1;
    frame.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;border:0;left:-10px;top:-10px";
    const workerSource = `
      const __pending = new Map();
      let __next = 0;
      Object.defineProperty(self, "VocPlugin", { configurable: false, writable: false, value: Object.freeze({
        invoke(toolId, resource, input) {
          if (typeof toolId !== "string" || typeof resource !== "string") return Promise.reject(new Error("Invalid tool request"));
          const id = String(++__next);
          return new Promise((resolve, reject) => {
            __pending.set(id, { resolve, reject });
            self.postMessage({ kind: "tool", id, toolId, resource, input });
          });
        }
      }) });
      self.addEventListener("message", event => {
        const message = event.data;
        if (!message || message.kind !== "reply" || typeof message.id !== "string") return;
        const pending = __pending.get(message.id);
        if (!pending) return;
        __pending.delete(message.id);
        if (message.ok) pending.resolve(message.value);
        else pending.reject(new Error("Host tool request was denied."));
      });
      (async () => {
        try {
          const result = await (async () => { ${source}\n })();
          self.postMessage({ kind: "done", value: result === undefined ? null : result });
        } catch (error) {
          self.postMessage({ kind: "error", message: String(error && error.message || "Plugin failed").slice(0, 300) });
        }
      })();
    `;
    const encodedWorker = JSON.stringify(workerSource).replace(/</g, "\\u003c");
    frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><script>
      const code = ${encodedWorker};
      const blobUrl = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      const worker = new Worker(blobUrl);
      worker.onmessage = event => parent.postMessage(event.data, "*");
      worker.onerror = () => parent.postMessage({ kind: "error", message: "Plugin worker failed." }, "*");
      addEventListener("message", event => { if (event.source === parent) worker.postMessage(event.data); });
    </script>`;
    document.body.appendChild(frame);

    return new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        if (settled) return;
        settled = true;
        window.removeEventListener("message", onMessage);
        signal?.removeEventListener("abort", onAbort);
        clearTimeout(timer);
        frame.remove();
      };
      const finish = (error: Error | null, value?: unknown) => {
        cleanup();
        if (error) reject(error); else resolve(value);
      };
      const onAbort = () => finish(new VocError("Plugin execution was cancelled.", "PLUGIN_CANCELLED"));
      const onMessage = (event: MessageEvent) => {
        if (event.source !== frame.contentWindow || event.origin !== "null") return;
        const message = event.data as Record<string, unknown> | null;
        if (!message || typeof message !== "object") return;
        let size: number;
        try { size = new TextEncoder().encode(JSON.stringify(message)).byteLength; }
        catch { finish(new VocError("Plugin sent an invalid message.", "INVALID_PLUGIN_MESSAGE")); return; }
        if (size > MAX_MESSAGE_BYTES) { finish(new VocError("Plugin message exceeds the size limit.", "PLUGIN_MESSAGE_TOO_LARGE")); return; }
        if (message.kind === "done") { finish(null, message.value); return; }
        if (message.kind === "error") { finish(new VocError("Plugin execution failed.", "PLUGIN_EXECUTION_FAILED")); return; }
        if (message.kind !== "tool" || typeof message.id !== "string" || typeof message.toolId !== "string" || typeof message.resource !== "string") return;
        const requestId = message.id;
        const toolId = message.toolId;
        const resource = message.resource;
        void invokeTool(toolId, resource, message.input).then(value => {
          let safeValue: unknown;
          try {
            const serialized = JSON.stringify(value === undefined ? null : value);
            if (typeof serialized !== "string" || new TextEncoder().encode(serialized).byteLength > MAX_MESSAGE_BYTES) throw new Error("invalid tool result");
            safeValue = JSON.parse(serialized);
            frame.contentWindow?.postMessage({ kind: "reply", id: requestId, ok: true, value: safeValue }, "*");
          } catch {
            frame.contentWindow?.postMessage({ kind: "reply", id: requestId, ok: false }, "*");
          }
        }, () => frame.contentWindow?.postMessage({ kind: "reply", id: requestId, ok: false }, "*"));
      };
      const timer = setTimeout(() => finish(new VocError("Plugin execution timed out.", "PLUGIN_TIMEOUT")), this.timeoutMs);
      window.addEventListener("message", onMessage);
      signal?.addEventListener("abort", onAbort, { once: true });
      if (signal?.aborted) onAbort();
    });
  }
}
