import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { SimulatedBackend } from "../src/simulator.js";
import { createApi } from "../src/http.js";
test("authenticated API, accepted commands, validation and device management",async t=>{
  const backend=new SimulatedBackend();await backend.start();
  const token="test-token";
  const server=createApi({backend,token,simulated:true,mqttConnected:()=>false,webPath:"web"});
  server.listen(0,"127.0.0.1");await once(server,"listening");
  t.after(()=>{server.closeAllConnections();server.close();});
  const addr=server.address();assert(addr&&typeof addr!=="string");
  const url="http://127.0.0.1:"+addr.port;
  async function req(path:string,method="GET",body?:unknown,auth=true) {
    return fetch(url+path,{method,headers:{...(auth?{Authorization:"Bearer "+token}:{}),...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)});
  }
  assert.equal((await req("/api/status","GET",undefined,false)).status,401);
  assert.equal((await req("/")).status,200);
  let snapshot=await (await req("/api/status")).json();assert.equal(snapshot.endpoints.length,2);assert.equal(snapshot.simulated,true);
  assert.equal((await req("/api/nodes/demo/1/state","PUT",{state:"true"})).status,400);
  assert.equal((await req("/api/nodes/demo/1/state","PUT",{state:true})).status,200);
  snapshot=await (await req("/api/status")).json();assert.equal(snapshot.endpoints[0].state,true);
  assert.equal((await req("/api/nodes/unknown/1/state","PUT",{state:true})).status,404);
  assert.equal((await req("/api/commission","POST",{code:"bad"})).status,400);
  const commission=await req("/api/commission","POST",{code:"12345678901"});assert.equal(commission.status,201);
  const {nodeId}=await commission.json();
  assert.equal((await req("/api/nodes/"+nodeId,"DELETE")).status,200);
  assert.equal((await req("/api/nodes/"+nodeId,"DELETE")).status,404);
});
