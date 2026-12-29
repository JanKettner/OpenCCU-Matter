import { createSocket } from "node:dgram";
import { createHash } from "node:crypto";
import { networkInterfaces } from "node:os";
import { ServerNode } from "@matter/main";
const report:Record<string,unknown>={node:process.version,arch:process.arch,platform:process.platform,
  crypto:createHash("sha256").update("openccu-matter").digest("hex").length===64,
  matter:typeof ServerNode.create==="function",ipv6Socket:false,ipv6Interface:false};
const socket=createSocket("udp6");
try {
  await new Promise<void>((resolve,reject)=>{socket.once("error",reject);socket.bind(0,"::1",resolve);});
  report.ipv6Socket=true;
} catch(e) { report.ipv6SocketError=(e as Error).message; }
finally { try { socket.close() } catch {} }
try { report.ipv6Interface=Object.values(networkInterfaces()).flat().some(i=>i?.family==="IPv6"&&!i.internal); }
catch(e) { report.ipv6InterfaceError=(e as Error).message; }
console.log(JSON.stringify(report,null,2));
if(!report.matter || !report.crypto || !report.ipv6Socket || !report.ipv6Interface) process.exitCode=1;
