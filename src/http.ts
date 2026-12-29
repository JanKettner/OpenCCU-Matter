import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { type MatterBackend, RequestError, normalizeCode, validateAddress, NODE_ID, topicFor } from "./model.js";

interface HttpOptions {
  token: string; backend: MatterBackend; simulated: boolean;
  mqttConnected: () => boolean; webPath: string;
}
function authorized(header: string | undefined, token: string) {
  const given = Buffer.from(header ?? ""); const want = Buffer.from("Bearer " + token);
  return given.length === want.length && timingSafeEqual(given, want);
}
function send(res: ServerResponse,status:number,body:unknown) {
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(body));
}
async function json(req: IncomingMessage): Promise<Record<string,unknown>> {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") throw new RequestError(415,"JSON erforderlich");
  const chunks: Buffer[] = []; let size=0;
  for await (const chunk of req) {
    const b = Buffer.from(chunk); size+=b.length;
    if(size>4096) throw new RequestError(413,"Anfrage zu groß");
    chunks.push(b);
  }
  try {
    const data:unknown=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw Error();
    return data as Record<string,unknown>;
  } catch { throw new RequestError(400,"Ungültiges JSON"); }
}
export function createApi(opts: HttpOptions) {
  const server = createServer({requestTimeout:10000,headersTimeout:8000}, async(req,res) => {
    res.setHeader("X-Frame-Options","DENY");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
    try {
      const path=(req.url ?? "").split("?")[0]!;
      if(req.method==="GET" && ["/","/app.js","/style.css"].includes(path)) {
        const file = path==="/" ? "index.html" : path.slice(1);
        const mime = file.endsWith(".js") ? "application/javascript" : file.endsWith(".css") ? "text/css" : "text/html";
        res.writeHead(200,{"Content-Type":mime+"; charset=utf-8","X-Content-Type-Options":"nosniff"});
        res.end(await readFile(opts.webPath+"/"+file)); return;
      }
      if (!authorized(req.headers.authorization,opts.token)) throw new RequestError(401,"Zugriff verweigert");
      if(req.method==="GET" && path==="/api/status") return send(res,200,{simulated:opts.simulated,mqtt:opts.mqttConnected(),endpoints:opts.backend.list().map(e=>({...e,
        commandTopic:topicFor(e.nodeId,e.endpoint,"set"),stateTopic:topicFor(e.nodeId,e.endpoint,"state"),onlineTopic:topicFor(e.nodeId,e.endpoint,"online")
      }))});
      if(req.method==="POST" && path==="/api/commission") {
        const body=await json(req);
        const nodeId=await opts.backend.commission(normalizeCode(body.code));
        return send(res,201,{nodeId});
      }
      const stateMatch=/^\/api\/nodes\/([a-z][a-z0-9-]{0,62})\/([0-9]{1,5})\/state$/.exec(path);
      if(req.method==="PUT" && stateMatch) {
        const nodeId=stateMatch[1]!, endpoint=Number(stateMatch[2]);
        validateAddress(nodeId,endpoint);
        const body=await json(req);
        if(typeof body.state!=="boolean") throw new RequestError(400,"state muss boolesch sein");
        await opts.backend.setState(nodeId,endpoint,body.state);
        return send(res,200,{accepted:true});
      }
      const remove=/^\/api\/nodes\/([a-z][a-z0-9-]{0,62})$/.exec(path);
      if(req.method==="DELETE" && remove && NODE_ID.test(remove[1]!)) {
        await opts.backend.remove(remove[1]!);
        return send(res,200,{removed:true});
      }
      throw new RequestError(404,"Nicht gefunden");
    } catch(e) {
      if(!res.headersSent) send(res,e instanceof RequestError?e.status:500,{error:e instanceof RequestError?e.message:"Interner Fehler"});
      else res.end();
    }
  });
  return server;
}
