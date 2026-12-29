import { randomUUID } from "node:crypto";
import { type MatterBackend, type SwitchEndpoint, RequestError } from "./model.js";

/** Explicit in-memory simulator. No Matter networking or persisted fabrics. */
export class SimulatedBackend implements MatterBackend {
  readonly endpoints = new Map<string, SwitchEndpoint>();
  async start() {
    this.endpoints.set("demo/1", {nodeId:"demo", endpoint:1, name:"Simulierte Steckdose", online:true,state:false});
    this.endpoints.set("demo/2", {nodeId:"demo", endpoint:2, name:"Simulierte Leuchte", online:true,state:true});
  }
  list() { return Array.from(this.endpoints.values(), e => ({...e})); }
  async commission(_code: string) {
    const nodeId = "sim-" + randomUUID();
    this.endpoints.set(nodeId+"/1",{nodeId,endpoint:1,name:"Simulierte Steckdose",online:true,state:false});
    return nodeId;
  }
  async setState(nodeId: string, endpoint: number, state: boolean) {
    const e = this.endpoints.get(nodeId+"/"+endpoint);
    if (!e) throw new RequestError(404,"Gerät nicht gefunden");
    if (!e.online) throw new RequestError(503,"Gerät offline");
    e.state = state;
  }
  async remove(nodeId: string) {
    const matches = [...this.endpoints].filter(([,e]) => e.nodeId === nodeId);
    if (!matches.length) throw new RequestError(404, "Gerät nicht gefunden");
    for (const [k] of matches) this.endpoints.delete(k);
  }
  async close() { this.endpoints.clear(); }
}
