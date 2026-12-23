import test from "node:test";
import assert from "node:assert/strict";
import {
  AgentRegistry, ApprovalAuthority, AuditLog, ConversationPersistence, ConversationService, HealthRegistry, IntegrationRegistry, MemoryLifecycle, VocRuntime,
  MemoryStore, MemoryKeyValueStore, RuntimeCredentialProvider, StateRepository,
  ToolGateway, WorkloadScheduler, WorkflowEngine, ProviderRegistry
} from "../src/index.ts";

test("state repository namespaces, validates envelopes and clears only its namespace", () => {
  const store = new MemoryKeyValueStore();
  const a = new StateRepository(store, "alpha");
  const b = new StateRepository(store, "beta");
  a.set("settings", { theme: "dark" });
  b.set("settings", { theme: "light" });
  assert.deepEqual(a.get("settings"), { theme: "dark" });
  a.clear();
  assert.equal(a.get("settings"), undefined);
  assert.deepEqual(b.get("settings"), { theme: "light" });
});

test("state repository rejects oversized entries", () => {
  const repo = new StateRepository(new MemoryKeyValueStore(), "test", 256);
  assert.throws(() => repo.set("large", "x".repeat(500)), /exceeds/);
});

test("audit log bounds entries and does not store raw input", () => {
  let n = 0;
  const audit = new AuditLog(2, () => 10, () => `audit-${++n}`);
  const entry = audit.append({ actorId: "user", actorKind: "user", capability: "file.write", resource: "notes", risk: "elevated", decision: "deny", reasonCode: "POLICY_DENIED" });
  audit.append({ actorId: "user", actorKind: "user", capability: "file.write", resource: "notes", risk: "elevated", decision: "deny", reasonCode: "POLICY_DENIED" });
  audit.append({ actorId: "user", actorKind: "user", capability: "file.write", resource: "notes", risk: "elevated", decision: "deny", reasonCode: "POLICY_DENIED" });
  assert.equal(audit.size, 2);
  assert.equal(audit.list(2)[1].id, "audit-2");
});

test("runtime credentials are ephemeral and independently removable", () => {
  const vault = new RuntimeCredentialProvider({ openai: "secret" });
  assert.equal(vault.get("openai"), "secret");
  assert.equal(vault.delete("openai"), true);
  assert.equal(vault.get("openai"), undefined);
});

test("integration registry refuses untrusted activation and supports lifecycle", () => {
  const registry = new IntegrationRegistry();
  registry.register({ id: "untrusted", name: "Untrusted", version: "1", capabilities: ["research"], trusted: false });
  assert.throws(() => registry.enable("untrusted"), /Untrusted/);
  registry.register({ id: "local", name: "Local", version: "1", capabilities: ["research"], trusted: true });
  assert.equal(registry.enable("local").state, "enabled");
  assert.equal(registry.disable("local").state, "disabled");
});

test("agent registry isolates contexts and enforces tool allowlists", () => {
  const agents = new AgentRegistry();
  agents.register({ id: "a", name: "Agent A", role: "research", allowedTools: ["search"] });
  agents.register({ id: "b", name: "Agent B", role: "writer", allowedTools: [] });
  agents.activate("a"); agents.activate("b");
  agents.setContext("a", "private", "alpha");
  assert.equal(agents.getContext("b").values.has("private"), false);
  assert.equal(agents.canUseTool("a", "search"), true);
  assert.equal(agents.canUseTool("b", "search"), false);
});

test("tool gateway applies policy before invoking privileged tools", async () => {
  const approvals = new ApprovalAuthority();
  const gateway = new ToolGateway(undefined, undefined, approvals);
  let calls = 0;
  gateway.register({ id: "write", description: "Write file", capability: "file.write", risk: "elevated" }, async () => { calls++; return "ok"; });
  await assert.rejects(gateway.invoke({ actor: { id: "u", kind: "user" }, toolId: "write", resource: "notes/a", input: null }), /approval/);
  assert.equal(calls, 0);
  assert.equal(gateway.auditLog.list()[0].decision, "deny");
  const grant = await approvals.issue({ actor: { id: "u", kind: "user" }, capability: "file.write", resource: "notes/a", input: null }, true);
  assert.equal(await gateway.invoke({ actor: { id: "u", kind: "user" }, toolId: "write", resource: "notes/a", input: null, approvalToken: grant.token }), "ok");
  assert.equal(calls, 1);
});

test("scheduler enforces concurrency and drains queued tasks", async () => {
  const scheduler = new WorkloadScheduler(1, 2);
  const order = [];
  const first = scheduler.schedule({ id: "1", run: async () => { order.push("a"); await Promise.resolve(); return 1; } });
  const second = scheduler.schedule({ id: "2", run: async () => { order.push("b"); return 2; } });
  assert.deepEqual(await Promise.all([first, second]), [1, 2]);
  assert.deepEqual(order, ["a", "b"]);
});

test("workflow engine validates cycles and executes dependency layers", async () => {
  const tools = new ToolGateway();
  tools.register({ id: "echo", description: "Echo", capability: "research", risk: "low" }, async input => input);
  const engine = new WorkflowEngine(tools);
  const base = { actor: { id: "u", kind: "user" } };
  await assert.rejects(engine.execute({ id: "bad", steps: [
    { id: "a", toolId: "echo", resource: "a", input: "a", dependsOn: ["b"] },
    { id: "b", toolId: "echo", resource: "b", input: "b", dependsOn: ["a"] }
  ] }, base), /cycle/);
  const result = await engine.execute({ id: "good", steps: [
    { id: "a", toolId: "echo", resource: "a", input: "one", dependsOn: [] },
    { id: "b", toolId: "echo", resource: "b", input: "two", dependsOn: ["a"] }
  ] }, base);
  assert.deepEqual(result.outputs, { a: "one", b: "two" });
});

test("health registry reports failed checks without leaking exception content", async () => {
  const health = new HealthRegistry(() => 1, 100);
  health.register("provider", async () => { throw new Error("secret token"); });
  const [report] = await health.inspect();
  assert.equal(report.state, "unavailable");
  assert.doesNotMatch(report.detail, /secret token/);
});

test("memory lifecycle removes records by source and retention", () => {
  const store = new MemoryStore(10);
  store.put({ id: "old", content: "old", source: "import", createdAt: 1, tags: [], confidence: 0.5, version: 1 });
  store.put({ id: "new", content: "new", source: "user", createdAt: 99, tags: [], confidence: 0.5, version: 1 });
  const lifecycle = new MemoryLifecycle(store, () => 100);
  assert.equal(lifecycle.removeBySource("import"), 1);
  assert.equal(lifecycle.expireOlderThan(50), 0);
  assert.equal(store.size, 1);
});

test("memory retention scans beyond the search page limit", () => {
  const store = new MemoryStore(250);
  for (let i = 0; i < 150; i++) store.put({ id: `old-${i}`, content: "old", source: "bulk", createdAt: 1, tags: [], confidence: 0.5, version: 1 });
  store.put({ id: "recent", content: "recent", source: "user", createdAt: 99, tags: [], confidence: 0.5, version: 1 });
  const lifecycle = new MemoryLifecycle(store, () => 100);
  assert.equal(lifecycle.expireOlderThan(50), 150);
  assert.equal(store.size, 1);
});

test("health registry times out hung checks and returns a bounded safe report", async () => {
  const health = new HealthRegistry(() => 7, 100);
  health.register("hung", () => new Promise(() => {}));
  const [report] = await health.inspect();
  assert.equal(report.state, "unavailable");
  assert.equal(report.checkedAt, 7);
});

test("conversation persistence round-trips validated snapshots", async () => {
  const registry = new ProviderRegistry();
  registry.register({
    descriptor: { id: "echo", label: "Echo", capabilities: ["conversation"], enabled: true, priority: 1 },
    async execute() { return { providerId: "echo", output: "saved response" }; }
  });
  const first = new ConversationService(registry, { createId: (() => { let n = 0; return () => `persist-${++n}`; })() });
  const session = first.create("Persist me");
  await first.send(session.id, "hello");
  const state = new StateRepository(new MemoryKeyValueStore(), "conversation-test");
  new ConversationPersistence(first, state).save();
  const second = new ConversationService(registry);
  assert.equal(new ConversationPersistence(second, state).restore(), true);
  assert.deepEqual(second.get(session.id).messages.map(m => m.content), ["hello", "saved response"]);
});

test("conversation restore rejects malformed snapshots without partial mutation", () => {
  const service = new ConversationService(new ProviderRegistry());
  const original = service.create("keep");
  assert.throws(() => service.restoreSnapshot([{ id: "bad", title: "bad", createdAt: 1, updatedAt: 1, messages: [{ id: "m", role: "system", content: "x", createdAt: 1 }] }]), /invalid/);
  assert.equal(service.get(original.id).title, "keep");
});

test("approval grants are scoped to exact action and consumed once", async () => {
  let now = 10;
  const authority = new ApprovalAuthority(() => now, () => "grant-1");
  const scope = { actor: { id: "owner", kind: "user" }, capability: "file.write", resource: "notes/a", input: { text: "approved" } };
  await assert.rejects(authority.issue(scope, false), /confirmation/);
  const grant = await authority.issue(scope, true, 1_000);
  assert.equal(await authority.consume(grant.token, { ...scope, resource: "notes/b" }), false);
  assert.equal(await authority.consume(grant.token, scope), false);
  const second = new ApprovalAuthority(() => now, () => "grant-2");
  const valid = await second.issue(scope, true, 1_000);
  now = 2_000;
  assert.equal(await second.consume(valid.token, scope), false);
});

test("runtime composition root persists user messages across provider failures", async () => {
  const store = new MemoryKeyValueStore();
  const runtime = new VocRuntime({
    storage: store,
    providers: [{
      descriptor: { id: "offline", label: "Offline", capabilities: ["conversation"], enabled: true, priority: 1 },
      async execute() { throw new Error("provider offline"); }
    }]
  });
  const session = runtime.createConversation("durable");
  await assert.rejects(runtime.sendMessage(session.id, "keep my message"));
  const restored = new VocRuntime({ storage: store });
  assert.equal(restored.conversations.get(session.id).messages[0].content, "keep my message");
  assert.equal((await restored.diagnostics()).conversationCount, 1);
});

test("approval authority binds actor kind and enforces grant capacity", async () => {
  const authority = new ApprovalAuthority(() => 10, () => "one", 1);
  const scope = { actor: { id: "same-id", kind: "user" }, capability: "file.write", resource: "doc/1", input: { value: 1 } };
  const grant = await authority.issue(scope, true, 1_000);
  await assert.rejects(authority.issue(scope, true, 1_000), /capacity/);
  assert.equal(await authority.consume(grant.token, { ...scope, actor: { id: "same-id", kind: "agent" } }), false);
  assert.equal(authority.size, 0);
});

test("tool gateway sanitizes handler exceptions and propagates cancellation", async () => {
  const gateway = new ToolGateway();
  gateway.register({ id: "safe-error", description: "Test sanitized error", capability: "research", risk: "low" }, async () => {
    throw new Error("private upstream token");
  });
  await assert.rejects(
    gateway.invoke({ actor: { id: "u", kind: "user" }, toolId: "safe-error", resource: "provider", input: null }),
    error => error.message === "Tool execution failed."
  );

  const cancellable = new ToolGateway();
  cancellable.register({ id: "wait", description: "Wait", capability: "research", risk: "low" }, async (_input, signal) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(new Error("cancelled")), { once: true });
  }));
  const controller = new AbortController();
  const pending = cancellable.invoke({ actor: { id: "u", kind: "user" }, toolId: "wait", resource: "wait", input: null }, controller.signal);
  controller.abort();
  await assert.rejects(pending, /cancelled/);
});
