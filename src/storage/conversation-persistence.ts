import { VocError } from "../core/errors.ts";
import type { ConversationService, ConversationSnapshot } from "../conversation/conversation-service.ts";
import { StateRepository } from "./state-repository.ts";

export class ConversationPersistence {
  private readonly conversations: ConversationService;
  private readonly state: StateRepository;
  private readonly key: string;
  constructor(conversations: ConversationService, state: StateRepository, key = "conversations") {
    this.conversations = conversations; this.state = state; this.key = key;
    if (!key.trim()) throw new VocError("Conversation persistence key is required.", "INVALID_STATE_KEY");
  }
  save(): void { this.state.set(this.key, this.conversations.exportSnapshot()); }
  restore(): boolean {
    const snapshot = this.state.get<unknown>(this.key);
    if (snapshot === undefined) return false;
    this.conversations.restoreSnapshot(snapshot);
    return true;
  }
  export(): readonly ConversationSnapshot[] { return this.conversations.exportSnapshot(); }
}
