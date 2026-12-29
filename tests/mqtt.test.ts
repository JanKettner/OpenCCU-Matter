import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import { createRequire } from "node:module";
const { createBroker } = createRequire(import.meta.url)("aedes") as typeof import("aedes");
import mqtt from "mqtt";
import { SimulatedBackend } from "../src/simulator.js";
import { MqttBridge } from "../src/mqtt-bridge.js";
import { topicFor } from "../src/model.js";
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function eventually(fn:()=>boolean) {
  for(let i=0;i<80;i++){if(fn())return;await pause(50)}
  assert.fail("Timed out waiting for MQTT");
}
test("MQTT round trip (real broker; simulated Matter), retained replay and offline", {timeout:15000},async t=>{
  const broker=createBroker();
  const server=createServer(broker.handle);
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const addr=server.address();assert(addr&&typeof addr!=="string");
  const url="mqtt://127.0.0.1:"+addr.port;
  const observer=mqtt.connect(url,{reconnectPeriod:0});
  const backend=new SimulatedBackend();await backend.start();
  const bridge=new MqttBridge(backend,{url});
  t.after(async()=>{await bridge.close();await observer.endAsync(true);await new Promise<void>(r=>broker.close(r));server.close();});
  await once(observer,"connect");
  const messages=new Map<string,string>();
  observer.on("message",(topic,payload)=>messages.set(topic,payload.toString()));
  await observer.subscribeAsync("openccu-matter/#");
  // A pre-existing retained command must not switch a device during startup.
  const command=topicFor("demo",1,"set"),state=topicFor("demo",1,"state"),online=topicFor("demo",1,"online");
  await observer.publishAsync(command,"true",{retain:true,qos:1});
  bridge.start();
  await eventually(()=>messages.get(state)==="false");
  assert.equal(backend.list()[0]?.state,false);
  await observer.publishAsync(command,"true",{retain:false,qos:1});
  await eventually(()=>messages.get(state)==="true");
  assert.equal(backend.list()[0]?.state,true);
  backend.endpoints.get("demo/1")!.online=false;
  await eventually(()=>messages.get(online)==="false"&&messages.get(state)==="");
  await observer.publishAsync(command,"false",{retain:false,qos:1});
  await pause(150);
  assert.equal(backend.list()[0]?.state,true);
});
