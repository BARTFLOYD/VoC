import { VocError, NotFoundError } from "../core/errors.ts";
export type JobState = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export interface JobSnapshot { readonly id: string; readonly state: JobState; readonly createdAt: number; readonly updatedAt: number; readonly error?: string; }
const TERMINAL = new Set<JobState>(["succeeded", "failed", "cancelled"]);
export class JobManager {
  private readonly jobs = new Map<string, JobSnapshot>();
  private readonly maxJobs: number;
  constructor(maxJobs = 500) { this.maxJobs = maxJobs; }
  create(id: string): JobSnapshot { if (!id.trim() || this.jobs.has(id)) throw new VocError("Job id must be unique and non-empty.", "INVALID_JOB"); if (this.jobs.size >= this.maxJobs) throw new VocError("Job capacity reached.", "JOB_CAPACITY"); const now=Date.now(); const job=Object.freeze({id,state:"queued" as const,createdAt:now,updatedAt:now}); this.jobs.set(id,job); return job; }
  transition(id: string, state: JobState, error?: string): JobSnapshot { const old=this.jobs.get(id); if (!old) throw new NotFoundError(`Job not found: ${id}`); if (TERMINAL.has(old.state)) throw new VocError("Terminal jobs cannot transition.", "INVALID_TRANSITION"); const allowed: Record<JobState, readonly JobState[]> = {queued:["running","cancelled"],running:["succeeded","failed","cancelled"],succeeded:[],failed:[],cancelled:[]}; if (!allowed[old.state].includes(state)) throw new VocError(`Invalid transition ${old.state} -> ${state}`, "INVALID_TRANSITION"); const next=Object.freeze({...old,state,updatedAt:Date.now(),...(error?{error}: {})}); this.jobs.set(id,next); return next; }
  get(id: string): JobSnapshot | undefined { return this.jobs.get(id); }
}
