import test from "node:test";
import assert from "node:assert/strict";
import { ConversationService, OpenAICompatibleProvider, ProviderRegistry } from "../src/index.ts";

test("conversation service preserves transcript and records provider response", async () => {
  const registry = new ProviderRegistry();
  registry.register({
    descriptor: { id: "test", label: "Test", capabilities: ["conversation"], enabled: true, priority: 1 },
    async execute(request) {
      const messages = JSON.parse(request.metadata.messages);
      assert.equal(messages.at(-1).content, "Hello VoC");
      return { providerId: "test", output: "Hello. How can I help?" };
    }
  });
  const service = new ConversationService(registry, { createId: (() => { let n = 0; return () => `id-${++n}`; })(), now: () => 100 });
  const conversation = service.create();
  const result = await service.send(conversation.id, "Hello VoC");
  assert.equal(result.messages.length, 2);
  assert.equal(result.messages[0].role, "user");
  assert.equal(result.messages[1].content, "Hello. How can I help?");
  assert.equal(result.title, "Hello VoC");
});

test("conversation service keeps user input when provider fails", async () => {
  const registry = new ProviderRegistry();
  registry.register({
    descriptor: { id: "offline", label: "Offline", capabilities: ["conversation"], enabled: true, priority: 1 },
    async execute() { throw new Error("offline"); }
  });
  const service = new ConversationService(registry);
  const conversation = service.create();
  await assert.rejects(service.send(conversation.id, "Keep this input"));
  assert.equal(service.get(conversation.id).messages[0].content, "Keep this input");
});

test("conversation service rejects overlapping requests", async () => {
  let release;
  const registry = new ProviderRegistry();
  registry.register({
    descriptor: { id: "slow", label: "Slow", capabilities: ["conversation"], enabled: true, priority: 1 },
    execute: () => new Promise(resolve => { release = () => resolve({ providerId: "slow", output: "done" }); })
  });
  const service = new ConversationService(registry);
  const conversation = service.create();
  const first = service.send(conversation.id, "first");
  await new Promise(resolve => setTimeout(resolve, 0));
  await assert.rejects(service.send(conversation.id, "second"), /already being generated/);
  release();
  await first;
});

test("OpenAI-compatible provider validates secure endpoints", () => {
  assert.throws(() => new OpenAICompatibleProvider({
    id: "unsafe", label: "Unsafe", endpoint: "http://api.example.com/v1/chat/completions", model: "model"
  }), /HTTPS/);
  assert.doesNotThrow(() => new OpenAICompatibleProvider({
    id: "local", label: "Local", endpoint: "http://127.0.0.1:11434/v1/chat/completions", model: "model"
  }));
});

test("OpenAI-compatible provider sends chat transcript and maps usage", async () => {
  const originalFetch = globalThis.fetch;
  let observed;
  globalThis.fetch = async (url, init) => {
    observed = { url: String(url), init };
    return new Response(JSON.stringify({
      choices: [{ message: { content: "provider response" } }],
      usage: { prompt_tokens: 12, completion_tokens: 7 }
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const provider = new OpenAICompatibleProvider({
      id: "remote", label: "Remote", endpoint: "https://api.example.test/v1/chat/completions",
      apiKey: "runtime-secret", model: "test-model"
    });
    const result = await provider.execute({
      task: "conversation",
      input: "hello",
      metadata: { messages: JSON.stringify([{ role: "user", content: "hello" }]) }
    });
    assert.equal(observed.url, "https://api.example.test/v1/chat/completions");
    assert.equal(observed.init.headers.authorization, "Bearer runtime-secret");
    assert.equal(JSON.parse(observed.init.body).messages[0].content, "hello");
    assert.equal(result.output, "provider response");
    assert.deepEqual(result.usage, { inputTokens: 12, outputTokens: 7 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("OpenAI-compatible provider rejects oversized transcripts before network access", async () => {
  const provider = new OpenAICompatibleProvider({
    id: "remote", label: "Remote", endpoint: "https://api.example.test/v1/chat/completions", model: "test-model"
  });
  await assert.rejects(provider.execute({
    task: "conversation",
    input: "x",
    metadata: { messages: JSON.stringify([{ role: "user", content: "x".repeat(64_001) }]) }
  }), /transcript exceeds/);
});

test("OpenAI-compatible provider rejects oversized streamed responses", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(new Uint8Array(2048), { status: 200 });
  try {
    const provider = new OpenAICompatibleProvider({
      id: "bounded", label: "Bounded", endpoint: "https://api.example.test/v1/chat/completions",
      model: "test", maxResponseBytes: 1024
    });
    await assert.rejects(provider.execute({
      task: "conversation",
      input: "hello",
      metadata: { messages: JSON.stringify([{ role: "user", content: "hello" }]) }
    }), /size limit/);
  } finally { globalThis.fetch = originalFetch; }
});

test("OpenAI-compatible provider rejects unsafe custom headers", () => {
  assert.throws(() => new OpenAICompatibleProvider({
    id: "headers", label: "Headers", endpoint: "https://api.example.test/chat", model: "test",
    headers: { authorization: "override" }
  }), /custom provider headers/);
});

test("OpenAI-compatible provider does not start a request for an already-aborted signal", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response("{}"); };
  const controller = new AbortController();
  controller.abort();
  try {
    const provider = new OpenAICompatibleProvider({
      id: "cancelled", label: "Cancelled", endpoint: "https://api.example.test/chat", model: "test"
    });
    await assert.rejects(provider.execute({
      task: "conversation", input: "hello",
      metadata: { messages: JSON.stringify([{ role: "user", content: "hello" }]) }
    }, controller.signal), /cancelled/);
    assert.equal(calls, 0);
  } finally { globalThis.fetch = originalFetch; }
});
