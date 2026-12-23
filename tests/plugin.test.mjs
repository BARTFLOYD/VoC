import test from "node:test";
import assert from "node:assert/strict";
import { IntegrationRegistry, PluginManager, VocRuntime } from "../src/index.ts";

class FakeSandbox {
  async execute(id, source, invokeTool) {
    if (source.includes("call-tool")) return invokeTool("allowed", "resource/a", { value: 1 });
    return { plugin: id, result: "executed" };
  }
}
async function digest(source) {
  const value = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return [...new Uint8Array(value)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
test("plugin install verifies content digest and remains disabled until owner trust", async () => {
  const source = "return 'safe';";
  const manager = new PluginManager(new IntegrationRegistry(), new FakeSandbox(), async () => "ok");
  const manifest = { id: "sample", name: "Sample", version: "1.0.0", capabilities: [], allowedTools: [], sha256: await digest(source) };
  await manager.install(manifest, source);
  await assert.rejects(manager.execute("sample"), /trusted, enabled/);
  assert.throws(() => manager.enable("sample"), /Untrusted/);
  manager.trust("sample", true);
  manager.enable("sample");
  assert.deepEqual(await manager.execute("sample"), { plugin: "sample", result: "executed" });
});
test("plugin installation rejects digest mismatch and undeclared dependencies", async () => {
  const manager = new PluginManager(new IntegrationRegistry(), new FakeSandbox(), async () => null);
  const base = { id: "bad", name: "Bad", version: "1", capabilities: [], allowedTools: [], sha256: "0".repeat(64) };
  await assert.rejects(manager.install(base, "source"), /digest/);
  await assert.rejects(manager.install({ ...base, dependencies: ["remote-package"] }, "source"), /dependencies/);
});
test("plugin manager enforces manifest tool allowlist before dispatch", async () => {
  const source = "call-tool";
  const manager = new PluginManager(new IntegrationRegistry(), new FakeSandbox(), async () => "ok");
  await manager.install({ id: "limited", name: "Limited", version: "1", capabilities: [], allowedTools: [], sha256: await digest(source) }, source);
  manager.trust("limited", true);
  manager.enable("limited");
  await assert.rejects(manager.execute("limited"), /allowlist/);
});
test("runtime requires native owner confirmation before plugin trust", async () => {
  const requests = [];
  const runtime = new VocRuntime({ ownerApproval: async request => { requests.push(request); return true; } });
  const source = "return 'trusted';";
  const hash = await digest(source);
  await runtime.plugins.install({ id: "owner-gated", name: "Owner gated", version: "1", capabilities: [], allowedTools: [], sha256: hash }, source);
  await runtime.trustPlugin("owner-gated");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].capability, "plugin.trust");
  assert.match(requests[0].summary, new RegExp(hash));
  assert.equal(runtime.plugins.get("owner-gated").sha256, hash);
  assert.equal(runtime.plugins.list()[0].trusted, true);
});

test("runtime rejects undeclared capabilities and owner-gates exact privileged plugin calls", async () => {
  const approvals = [];
  let writes = 0;
  const runtime = new VocRuntime({ ownerApproval: async request => { approvals.push(request); return true; } });
  runtime.tools.register({ id: "write", description: "Write a note", capability: "file.write", risk: "elevated" }, async input => {
    writes++;
    return input;
  });
  const undeclared = { id: "plugin", name: "Plugin", version: "1", capabilities: [], allowedTools: ["write"], sha256: "0".repeat(64) };
  await assert.rejects(runtime.invokePluginTool("plugin", "write", "notes/a", { text: "x" }, undeclared), /capability is not declared/);
  assert.equal(writes, 0);
  const declared = { ...undeclared, capabilities: ["file.write"] };
  const result = await runtime.invokePluginTool("plugin", "write", "notes/a", { text: "approved" }, declared);
  assert.deepEqual(result, { text: "approved" });
  assert.equal(writes, 1);
  assert.equal(approvals.length, 1);
  assert.equal(approvals[0].capability, "file.write");
  assert.equal(approvals[0].resource, "notes/a");
});
