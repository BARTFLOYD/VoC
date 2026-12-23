import type { ProviderAdapter, ProviderDescriptor, ProviderRequest, ProviderResponse } from "../core/types.ts";
import { VocError } from "../core/errors.ts";

export interface ChatMessage {
  readonly role: "system" | "user" | "assistant";
  readonly content: string;
}
export interface OpenAICompatibleConfig {
  readonly id: string;
  readonly label: string;
  readonly endpoint: string;
  readonly apiKey?: string;
  readonly model: string;
  readonly priority?: number;
  readonly timeoutMs?: number;
  readonly maxResponseBytes?: number;
  readonly headers?: Readonly<Record<string, string>>;
}

const DEFAULT_TIMEOUT_MS = 45_000;
const DEFAULT_MAX_RESPONSE_BYTES = 2_000_000;
const MAX_INPUT_CHARS = 64_000;

async function readBoundedResponse(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      total += item.value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new VocError("Provider response exceeds the configured size limit.", "RESPONSE_TOO_LARGE");
      }
      chunks.push(item.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

export class OpenAICompatibleProvider implements ProviderAdapter {
  readonly descriptor: ProviderDescriptor;
  private readonly endpoint: URL;
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly maxResponseBytes: number;
  private readonly headers: Readonly<Record<string, string>>;

  constructor(config: OpenAICompatibleConfig) {
    if (!config.id.trim() || !config.label.trim() || !config.model.trim()) {
      throw new VocError("Provider id, label and model are required.", "INVALID_PROVIDER_CONFIG");
    }
    let endpoint: URL;
    try { endpoint = new URL(config.endpoint); }
    catch { throw new VocError("Provider endpoint must be an absolute URL.", "INVALID_PROVIDER_ENDPOINT"); }
    const localHost = endpoint.hostname === "localhost" || endpoint.hostname === "127.0.0.1" || endpoint.hostname === "::1";
    if (endpoint.username || endpoint.password) throw new VocError("Provider endpoint must not contain embedded credentials.", "INVALID_PROVIDER_ENDPOINT");
    if (endpoint.protocol !== "https:" && !(endpoint.protocol === "http:" && localHost)) {
      throw new VocError("Provider endpoints must use HTTPS, except for loopback local runtimes.", "INSECURE_PROVIDER_ENDPOINT");
    }
    if (!Number.isInteger(config.timeoutMs ?? DEFAULT_TIMEOUT_MS) || (config.timeoutMs ?? DEFAULT_TIMEOUT_MS) < 1_000) {
      throw new VocError("Provider timeout must be at least 1000ms.", "INVALID_PROVIDER_CONFIG");
    }
    if (!Number.isInteger(config.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES) || (config.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES) < 1_024) {
      throw new VocError("Response limit must be at least 1024 bytes.", "INVALID_PROVIDER_CONFIG");
    }
    const safeHeaders: Record<string, string> = {};
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      const normalized = name.toLowerCase();
      if (!/^x-[a-z0-9-]+$/.test(normalized) || /[\r\n]/.test(value)) {
        throw new VocError("Only safe x- custom provider headers are accepted.", "INVALID_PROVIDER_HEADER");
      }
      safeHeaders[normalized] = value;
    }
    this.endpoint = endpoint;
    this.apiKey = config.apiKey?.trim() || undefined;
    this.model = config.model.trim();
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxResponseBytes = config.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.headers = Object.freeze(safeHeaders);
    this.descriptor = Object.freeze({
      id: config.id.trim(),
      label: config.label.trim(),
      capabilities: Object.freeze(["conversation"]),
      enabled: true,
      priority: config.priority ?? 100
    });
  }

  async execute(request: ProviderRequest, signal?: AbortSignal): Promise<ProviderResponse> {
    if (request.task !== "conversation") throw new VocError(`Unsupported provider task: ${request.task}`, "UNSUPPORTED_PROVIDER_TASK");
    if (request.input.length > MAX_INPUT_CHARS) throw new VocError("Conversation input exceeds the configured limit.", "INPUT_TOO_LARGE");
    let messages: ChatMessage[];
    try {
      const rawMessages = request.metadata?.messages ?? "";
      if (rawMessages.length > MAX_INPUT_CHARS * 3) throw new Error("messages too large");
      const parsed: unknown = JSON.parse(rawMessages);
      if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 100) throw new Error("invalid messages");
      messages = parsed.map((item): ChatMessage => {
        if (!item || typeof item !== "object") throw new Error("invalid message");
        const candidate = item as Record<string, unknown>;
        if (!["system", "user", "assistant"].includes(String(candidate.role)) || typeof candidate.content !== "string") throw new Error("invalid message");
        return { role: candidate.role as ChatMessage["role"], content: candidate.content };
      });
    } catch {
      throw new VocError("Provider request is missing a valid message transcript.", "INVALID_PROVIDER_REQUEST");
    }
    const transcriptSize = messages.reduce((total, item) => total + item.content.length, 0);
    if (transcriptSize > MAX_INPUT_CHARS) throw new VocError("Conversation transcript exceeds the configured limit.", "INPUT_TOO_LARGE");

    if (signal?.aborted) throw new VocError("Provider request was cancelled.", "PROVIDER_CANCELLED");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new Error("Provider request timed out.")), this.timeoutMs);
    const relayAbort = () => controller.abort(signal?.reason);
    signal?.addEventListener("abort", relayAbort, { once: true });
    try {
      const headers: Record<string, string> = { "content-type": "application/json", ...this.headers };
      if (this.apiKey) headers.authorization = `Bearer ${this.apiKey}`;
      const response = await fetch(this.endpoint, {
        method: "POST", headers,
        body: JSON.stringify({ model: this.model, messages, stream: false }),
        signal: controller.signal,
        redirect: "error"
      });
      const declaredLength = Number(response.headers.get("content-length") ?? 0);
      if (declaredLength > this.maxResponseBytes) {
        await response.body?.cancel();
        throw new VocError("Provider response exceeds the configured size limit.", "RESPONSE_TOO_LARGE");
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new VocError(`Provider request failed with HTTP ${response.status}.`, "PROVIDER_HTTP_ERROR");
      }
      const raw = await readBoundedResponse(response, this.maxResponseBytes);
      let payload: unknown;
      try { payload = JSON.parse(raw); }
      catch { throw new VocError("Provider returned malformed JSON.", "INVALID_PROVIDER_RESPONSE"); }
      const choice = (payload as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0];
      const output = choice?.message?.content;
      if (typeof output !== "string" || !output.trim()) throw new VocError("Provider response did not contain assistant text.", "INVALID_PROVIDER_RESPONSE");
      const usage = (payload as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } }).usage;
      return {
        providerId: this.descriptor.id,
        output,
        ...(usage && typeof usage.prompt_tokens === "number" && typeof usage.completion_tokens === "number"
          ? { usage: { inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens } }
          : {})
      };
    } catch (error) {
      if (error instanceof VocError) throw error;
      if (signal?.aborted) throw new VocError("Provider request was cancelled.", "PROVIDER_CANCELLED");
      if (controller.signal.aborted) throw new VocError("Provider request timed out.", "PROVIDER_TIMEOUT");
      throw new VocError("Provider could not be reached.", "PROVIDER_UNAVAILABLE");
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", relayAbort);
    }
  }
}
