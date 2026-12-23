import { VocError } from "../core/errors.ts";
import type { JsonValue } from "../core/types.ts";
import { ToolGateway } from "../tools/tool-gateway.ts";
import type { ToolInvocation } from "../tools/tool-gateway.ts";
import { WorkloadScheduler } from "../runtime/workload-scheduler.ts";

export interface WorkflowStep {
  readonly id: string;
  readonly toolId: string;
  readonly resource: string;
  readonly input: JsonValue;
  readonly dependsOn: readonly string[];
}
export interface WorkflowDefinition { readonly id: string; readonly steps: readonly WorkflowStep[]; }
export interface WorkflowResult { readonly workflowId: string; readonly outputs: Readonly<Record<string, JsonValue>>; }

export class WorkflowEngine {
  private readonly tools: ToolGateway;
  private readonly scheduler: WorkloadScheduler;
  constructor(tools: ToolGateway, scheduler = new WorkloadScheduler(2, 100)) { this.tools = tools; this.scheduler = scheduler; }
  validate(definition: WorkflowDefinition): void {
    if (!definition.id.trim() || definition.steps.length === 0 || definition.steps.length > 100) throw new VocError("Workflow definition is invalid.", "INVALID_WORKFLOW");
    const ids = new Set<string>();
    for (const step of definition.steps) {
      if (!step.id.trim() || !step.toolId.trim() || ids.has(step.id)) throw new VocError("Workflow step identity is invalid or duplicated.", "INVALID_WORKFLOW_STEP");
      ids.add(step.id);
    }
    for (const step of definition.steps) for (const dependency of step.dependsOn) {
      if (!ids.has(dependency) || dependency === step.id) throw new VocError("Workflow dependency is missing or self-referential.", "INVALID_WORKFLOW_DEPENDENCY");
    }
    const visited = new Set<string>(), active = new Set<string>();
    const byId = new Map(definition.steps.map(step => [step.id, step]));
    const visit = (id: string) => {
      if (active.has(id)) throw new VocError("Workflow dependency cycle detected.", "WORKFLOW_CYCLE");
      if (visited.has(id)) return;
      active.add(id);
      for (const dep of byId.get(id)!.dependsOn) visit(dep);
      active.delete(id); visited.add(id);
    };
    for (const id of ids) visit(id);
  }
  async execute(definition: WorkflowDefinition, base: Omit<ToolInvocation, "toolId" | "resource" | "input" | "approvalToken">, signal?: AbortSignal): Promise<WorkflowResult> {
    this.validate(definition);
    const outputs: Record<string, JsonValue> = {};
    const remaining = new Map(definition.steps.map(step => [step.id, step]));
    while (remaining.size) {
      const ready = [...remaining.values()].filter(step => step.dependsOn.every(id => id in outputs));
      if (!ready.length) throw new VocError("Workflow could not make progress.", "WORKFLOW_DEADLOCK");
      const completed = await Promise.all(ready.map(step => this.scheduler.schedule({
        id: `${definition.id}:${step.id}`, signal,
        run: () => this.tools.invoke({ ...base, toolId: step.toolId, resource: step.resource, input: step.input }, signal)
      }).then(output => ({ id: step.id, output }))));
      for (const item of completed) { outputs[item.id] = item.output; remaining.delete(item.id); }
    }
    return Object.freeze({ workflowId: definition.id, outputs: Object.freeze({ ...outputs }) });
  }
}
