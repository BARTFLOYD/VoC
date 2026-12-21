import test from "node:test";
import assert from "node:assert/strict";
import { EventBus, JobManager, MemoryStore, PolicyEngine, ProviderRegistry } from "../src/index.ts";

test("event bus unsubscribes and dispatches", () => { const bus=new EventBus(); let seen=0; const off=bus.on("ping",v=>seen+=v); bus.emit("ping",3); off(); bus.emit("ping",4); assert.equal(seen,3); assert.equal(bus.listenerCount("ping"),0); });
test("policy denies privileged action without approval", () => { const p=new PolicyEngine(); const result=p.evaluate({actor:{id:"u",kind:"user"},capability:"terminal.execute",resource:"shell",risk:"critical",userApproved:false}); assert.equal(result.allowed,false); });
test("memory validates versions and searches", () => { const m=new MemoryStore(2); m.put({id:"a",content:"Rust runtime",source:"user",createdAt:1,tags:["native"],confidence:.9,version:1}); assert.equal(m.search("rust").length,1); assert.throws(()=>m.put({id:"a",content:"stale",source:"user",createdAt:2,tags:[],confidence:.5,version:1})); });
test("provider registry routes only supported enabled providers", async () => { const registry=new ProviderRegistry(); const adapter={descriptor:{id:"mock",label:"Mock",capabilities:["chat"],enabled:true,priority:1},async execute(req){return {providerId:"mock",output:req.input.toUpperCase()};}}; registry.register(adapter); assert.equal((await registry.route("chat","hello")).output,"HELLO"); });
test("job lifecycle rejects invalid transitions", () => { const jobs=new JobManager(); jobs.create("j1"); jobs.transition("j1","running"); jobs.transition("j1","succeeded"); assert.throws(()=>jobs.transition("j1","failed")); });
