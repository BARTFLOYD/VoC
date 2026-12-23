import { VocError } from "../core/errors.ts";

export interface ScheduledTask<T> {
  readonly id: string;
  readonly run: (signal: AbortSignal) => Promise<T>;
  readonly signal?: AbortSignal;
}
interface QueueItem<T> extends ScheduledTask<T> {
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
}
export class WorkloadScheduler {
  private readonly queue: QueueItem<unknown>[] = [];
  private active = 0;
  private readonly concurrency: number;
  private readonly maxQueue: number;
  constructor(concurrency = 2, maxQueue = 100) {
    this.concurrency = concurrency; this.maxQueue = maxQueue;
    if (!Number.isInteger(concurrency) || concurrency < 1 || !Number.isInteger(maxQueue) || maxQueue < 1) throw new VocError("Scheduler limits are invalid.", "INVALID_LIMIT");
  }
  schedule<T>(task: ScheduledTask<T>): Promise<T> {
    if (!task.id.trim()) return Promise.reject(new VocError("Task id is required.", "INVALID_TASK"));
    if (task.signal?.aborted) return Promise.reject(new VocError("Task was cancelled before scheduling.", "TASK_CANCELLED"));
    if (this.queue.length >= this.maxQueue) return Promise.reject(new VocError("Workload queue is full.", "QUEUE_FULL"));
    return new Promise<T>((resolve, reject) => {
      this.queue.push({ ...task, resolve, reject } as QueueItem<unknown>);
      this.drain();
    });
  }
  get queued(): number { return this.queue.length; }
  get running(): number { return this.active; }
  private drain(): void {
    while (this.active < this.concurrency && this.queue.length) {
      const item = this.queue.shift()!;
      if (item.signal?.aborted) { item.reject(new VocError("Task was cancelled before execution.", "TASK_CANCELLED")); continue; }
      this.active++;
      const controller = new AbortController();
      const relay = () => controller.abort(item.signal?.reason);
      item.signal?.addEventListener("abort", relay, { once: true });
      Promise.resolve().then(() => item.run(controller.signal)).then(item.resolve, item.reject).finally(() => {
        item.signal?.removeEventListener("abort", relay);
        this.active--; this.drain();
      });
    }
  }
}
