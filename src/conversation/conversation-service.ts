import type { ProviderResponse } from "../core/types.ts";
import { NotFoundError, VocError } from "../core/errors.ts";
import { ProviderRegistry } from "../providers/provider-registry.ts";

export interface ConversationMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: string;
  readonly createdAt: number;
  readonly providerId?: string;
}

export interface ConversationSnapshot {
  readonly id: string;
  readonly title: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly messages: readonly ConversationMessage[];
}

export interface ConversationServiceOptions {
  readonly maxConversations?: number;
  readonly maxMessagesPerConversation?: number;
  readonly systemPrompt?: string;
  readonly now?: () => number;
  readonly createId?: () => string;
}

const DEFAULT_SYSTEM_PROMPT = "You are VoC, a capable personal AI assistant. Be accurate, distinguish facts from uncertainty, and do not claim actions you have not performed.";
const MAX_MESSAGE_CHARS = 32_000;

export class ConversationService {
  private readonly providers: ProviderRegistry;
  private readonly conversations = new Map<string, ConversationSnapshot>();
  private readonly activeRequests = new Set<string>();
  private readonly maxConversations: number;
  private readonly maxMessages: number;
  private readonly systemPrompt: string;
  private readonly now: () => number;
  private readonly createId: () => string;

  constructor(providers: ProviderRegistry, options: ConversationServiceOptions = {}) {
    this.providers = providers;
    this.maxConversations = options.maxConversations ?? 100;
    this.maxMessages = options.maxMessagesPerConversation ?? 200;
    this.systemPrompt = options.systemPrompt ?? DEFAULT_SYSTEM_PROMPT;
    this.now = options.now ?? Date.now;
    this.createId = options.createId ?? (() => crypto.randomUUID());
    if (!Number.isInteger(this.maxConversations) || this.maxConversations < 1 ||
        !Number.isInteger(this.maxMessages) || this.maxMessages < 2) {
      throw new VocError("Conversation limits are invalid.", "INVALID_LIMIT");
    }
  }

  create(title = "New conversation"): ConversationSnapshot {
    const cleanTitle = title.trim().slice(0, 120) || "New conversation";
    if (this.conversations.size >= this.maxConversations) {
      throw new VocError("Conversation capacity reached.", "CONVERSATION_CAPACITY");
    }
    const id = this.createId();
    if (!id || this.conversations.has(id)) throw new VocError("Conversation id collision.", "ID_COLLISION");
    const timestamp = this.now();
    const snapshot = this.freeze({ id, title: cleanTitle, createdAt: timestamp, updatedAt: timestamp, messages: [] });
    this.conversations.set(id, snapshot);
    return snapshot;
  }

  list(): readonly ConversationSnapshot[] {
    return [...this.conversations.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }


  exportSnapshot(): readonly ConversationSnapshot[] {
    return Object.freeze(this.list().map(item => this.freeze(item)));
  }

  restoreSnapshot(value: unknown): void {
    if (this.activeRequests.size) throw new VocError("Cannot restore while conversations are active.", "CONVERSATION_BUSY");
    if (!Array.isArray(value) || value.length > this.maxConversations) throw new VocError("Conversation snapshot is invalid.", "INVALID_CONVERSATION_SNAPSHOT");
    const restored = new Map<string, ConversationSnapshot>();
    for (const raw of value) {
      if (!raw || typeof raw !== "object") throw new VocError("Conversation snapshot entry is invalid.", "INVALID_CONVERSATION_SNAPSHOT");
      const item = raw as Record<string, unknown>;
      if (typeof item.id !== "string" || !item.id.trim() || typeof item.title !== "string" ||
          typeof item.createdAt !== "number" || !Number.isFinite(item.createdAt) ||
          typeof item.updatedAt !== "number" || !Number.isFinite(item.updatedAt) ||
          !Array.isArray(item.messages) || item.messages.length > this.maxMessages || restored.has(item.id)) {
        throw new VocError("Conversation snapshot metadata is invalid.", "INVALID_CONVERSATION_SNAPSHOT");
      }
      const seen = new Set<string>();
      const messages = item.messages.map((rawMessage): ConversationMessage => {
        if (!rawMessage || typeof rawMessage !== "object") throw new VocError("Conversation message snapshot is invalid.", "INVALID_CONVERSATION_SNAPSHOT");
        const message = rawMessage as Record<string, unknown>;
        if (typeof message.id !== "string" || !message.id.trim() || seen.has(message.id) ||
            (message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string" ||
            message.content.length > MAX_MESSAGE_CHARS || typeof message.createdAt !== "number" || !Number.isFinite(message.createdAt) ||
            (message.providerId !== undefined && typeof message.providerId !== "string")) {
          throw new VocError("Conversation message snapshot fields are invalid.", "INVALID_CONVERSATION_SNAPSHOT");
        }
        seen.add(message.id);
        return Object.freeze({ id: message.id, role: message.role, content: message.content, createdAt: message.createdAt,
          ...(typeof message.providerId === "string" ? { providerId: message.providerId } : {}) });
      });
      restored.set(item.id, this.freeze({ id: item.id, title: item.title.slice(0, 120), createdAt: item.createdAt, updatedAt: item.updatedAt, messages }));
    }
    this.conversations.clear();
    for (const [id, item] of restored) this.conversations.set(id, item);
  }

  get(id: string): ConversationSnapshot {
    const conversation = this.conversations.get(id);
    if (!conversation) throw new NotFoundError(`Conversation not found: ${id}`);
    return conversation;
  }

  async send(id: string, content: string, preferredProviderId?: string, signal?: AbortSignal): Promise<ConversationSnapshot> {
    const current = this.get(id);
    const message = content.trim();
    if (!message) throw new VocError("Message must not be empty.", "EMPTY_MESSAGE");
    if (message.length > MAX_MESSAGE_CHARS) throw new VocError("Message exceeds the configured limit.", "MESSAGE_TOO_LARGE");
    if (current.messages.length + 2 > this.maxMessages) throw new VocError("Conversation message capacity reached.", "MESSAGE_CAPACITY");
    if (this.activeRequests.has(id)) throw new VocError("A response is already being generated for this conversation.", "CONVERSATION_BUSY");
    if (signal?.aborted) throw new VocError("Provider request was cancelled.", "PROVIDER_CANCELLED");

    this.activeRequests.add(id);
    const userMessage: ConversationMessage = Object.freeze({
      id: this.createId(), role: "user", content: message, createdAt: this.now()
    });
    const pending = this.freeze({
      ...current,
      title: current.messages.length === 0 ? message.slice(0, 72) : current.title,
      updatedAt: userMessage.createdAt,
      messages: [...current.messages, userMessage]
    });
    this.conversations.set(id, pending);

    try {
      const transcript = [
        { role: "system", content: this.systemPrompt },
        ...pending.messages.map(item => ({ role: item.role, content: item.content }))
      ];
      const response: ProviderResponse = await this.providers.route(
        "conversation",
        message,
        preferredProviderId,
        signal,
        { messages: JSON.stringify(transcript) }
      );
      const assistantMessage: ConversationMessage = Object.freeze({
        id: this.createId(), role: "assistant", content: response.output,
        createdAt: this.now(), providerId: response.providerId
      });
      const completed = this.freeze({
        ...pending,
        updatedAt: assistantMessage.createdAt,
        messages: [...pending.messages, assistantMessage]
      });
      this.conversations.set(id, completed);
      return completed;
    } catch (error) {
      // Keep the user's message so a transient provider failure does not erase input.
      throw error;
    } finally {
      this.activeRequests.delete(id);
    }
  }

  delete(id: string): boolean {
    if (this.activeRequests.has(id)) throw new VocError("Cannot delete a conversation while a response is running.", "CONVERSATION_BUSY");
    return this.conversations.delete(id);
  }

  private freeze(value: ConversationSnapshot): ConversationSnapshot {
    return Object.freeze({ ...value, messages: Object.freeze([...value.messages]) });
  }
}
