import { mkdir, readFile, writeFile, chmod } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SimulatedBackend } from "./simulator.js";
import { createApi } from "./http.js";
import { MqttBridge } from "./mqtt-bridge.js";
import type { MatterBackend } from "./model.js";

process.umask(0o077);
const simulated=process.argv.includes("--simulate");
const data=resolve(process.env.OPENCCU_MATTER_DATA ?? (simulated?"data/simulator":"data/controller"));
await mkdir(data,{recursive:true,mode:0o700});
await chmod(data,0o700);
const tokenFile=resolve(data,"api-token");
let token: string;
try { token=(await readFile(tokenFile,"utf8")).trim(); }
catch(e) {
  if((e as NodeJS.ErrnoException).code!=="ENOENT") throw e;
  token=randomBytes(32).toString("hex");
  await writeFile(tokenFile,token+"\n",{flag:"wx",mode:0o600});
}
await chmod(tokenFile,0o600);
if(!/^[a-f0-9]{64}$/.test(token)) throw Error("Ungültige API-Token-Datei");

const port=Number(process.env.OPENCCU_MATTER_PORT??"8765");
if (!Number.isInteger(port)||port<1024||port>65535) throw Error("Ungültiger Port");
const brokerUrl=process.env.OPENCCU_MATTER_MQTT ?? (simulated?"":"mqtt://127.0.0.1:1883");
const parsed=brokerUrl ? new URL(brokerUrl):null;
if(parsed && !["mqtt:","mqtts:"].includes(parsed.protocol)) throw Error("Nur MQTT/MQTTS zulässig");
if(parsed && parsed.protocol==="mqtt:" && !["127.0.0.1","localhost","[::1]"].includes(parsed.hostname)) throw Error("Unverschlüsseltes MQTT nur auf Loopback zulässig");
if(parsed && (parsed.username || parsed.password)) throw Error("MQTT Zugangsdaten nicht in URL konfigurieren");

process.env.MATTER_STORAGE_PATH=resolve(data,"fabric");
process.env.MATTER_STORAGE_CLEAR="false";
process.env.MATTER_LOG_LEVEL="error";
process.env.MATTER_RUNTIME_SIGNALS="false";
process.env.MATTER_TRACE_ENABLE="false";
const backend: MatterBackend=simulated?new SimulatedBackend():new (await import("./matter-backend.js")).MatterJsBackend();
await backend.start();
const mqtt=brokerUrl?new MqttBridge(backend,{url:brokerUrl,username:process.env.OPENCCU_MATTER_MQTT_USER,password:process.env.OPENCCU_MATTER_MQTT_PASSWORD}):undefined;
const webPath=fileURLToPath(new URL("../../web",import.meta.url));
const server=createApi({token,backend,simulated,mqttConnected:()=>mqtt?.connected??false,webPath});
let closing=false;
async function shutdown() {
  if(closing)return;
  closing=true;
  server.close();
  await mqtt?.close();
  await backend.close();
}
process.once("SIGTERM",()=>{void shutdown().catch(()=>{process.exitCode=1;});});
process.once("SIGINT",()=>{void shutdown().catch(()=>{process.exitCode=1;});});
try {
  await new Promise<void>((res,rej)=>{server.once("error",rej);server.listen(port,"127.0.0.1",()=>res());});
  mqtt?.start();
  console.log(`OpenCCU-Matter ${simulated?"SIMULATION":"Controller"}: http://127.0.0.1:${port}\nAPI-Token-Datei: ${tokenFile}`);
} catch(e) { await shutdown(); throw e; }
