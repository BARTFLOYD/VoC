export type EventHandler<T> = (payload: T) => void;
export class EventBus<Events extends Record<string, unknown>> {
  private readonly handlers = new Map<keyof Events, Set<EventHandler<never>>>();
  on<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): () => void {
    const bucket = this.handlers.get(event) ?? new Set<EventHandler<never>>();
    bucket.add(handler as EventHandler<never>); this.handlers.set(event, bucket);
    return () => { bucket.delete(handler as EventHandler<never>); if (!bucket.size) this.handlers.delete(event); };
  }
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    for (const handler of [...(this.handlers.get(event) ?? [])]) (handler as EventHandler<Events[K]>)(payload);
  }
  listenerCount<K extends keyof Events>(event: K): number { return this.handlers.get(event)?.size ?? 0; }
  clear(): void { this.handlers.clear(); }
}
