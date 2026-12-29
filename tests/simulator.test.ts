import { test } from "node:test";
import assert from "node:assert/strict";
import { SimulatedBackend } from "../src/simulator.js";
test("simulation supports multiple endpoints and independent state",async()=>{
  const b=new SimulatedBackend();await b.start();
  assert.equal(b.list().length,2);
  await b.setState("demo",1,true);await b.setState("demo",2,false);
  assert.deepEqual(b.list().map(e=>e.state),[true,false]);
  b.endpoints.get("demo/1")!.online=false;
  await assert.rejects(b.setState("demo",1,false),/offline/);
  const id=await b.commission("12345678901");assert.equal(b.list().length,3);
  await b.remove(id);assert.equal(b.list().length,2);
  await b.remove("demo");assert.equal(b.list().length,0);
  await b.close();
});
