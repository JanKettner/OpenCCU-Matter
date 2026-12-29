import { randomUUID } from "node:crypto";
import { ServerNode } from "@matter/main";
import { OnOffClient } from "@matter/main/behaviors/on-off";
import { type MatterBackend, type SwitchEndpoint, RequestError, validateAddress } from "./model.js";

/** Only Matter IP commissioning is intended in this pre-release. */
export class MatterJsBackend implements MatterBackend {
  private controller?: ServerNode;
  private pairing = false;
  private readonly busy = new Set<string>();
  private get root() {
    if (!this.controller) throw new RequestError(503, "Matter-Controller nicht bereit");
    return this.controller;
  }
  async start() {
    // No commissionable server device is exposed. This is a pure controller.
    this.controller = await ServerNode.create({ id: "openccu-controller", commissioning: { enabled: false } });
    await this.controller.start();
  }
  list(): SwitchEndpoint[] {
    const result: SwitchEndpoint[] = [];
    for (const node of this.root.peers) {
      if (!node.lifecycle.isCommissioned) continue;
      if (!/^[a-z][a-z0-9-]{0,62}$/.test(node.id)) continue;
      for (const endpoint of node.endpoints) {
        if (endpoint.number === 0 || !endpoint.behaviors.has(OnOffClient)) continue;
        const state = endpoint.maybeStateOf(OnOffClient)?.onOff;
        const online = node.lifecycle.isConnected;
        result.push({
          nodeId: node.id, endpoint: endpoint.number,
          name: `Matter ${node.id.slice(-8)} · EP ${endpoint.number}`,
          online, state: online && typeof state === "boolean" ? state : null
        });
      }
    }
    return result.sort((a,b) => a.nodeId.localeCompare(b.nodeId) || a.endpoint-b.endpoint);
  }
  async commission(code: string) {
    if (this.pairing) throw new RequestError(409, "Commissioning läuft bereits");
    this.pairing = true;
    try {
      const id = "m-" + randomUUID();
      const node = await this.root.peers.commission({ id, pairingCode: code });
      return node.id;
    } catch {
      // Do not expose Matter setup codes through application errors or logs.
      throw new RequestError(502, "Matter-Anmeldung fehlgeschlagen: Pairing-Modus und IPv6/mDNS prüfen");
    } finally { this.pairing = false; }
  }
  async setState(nodeId: string, endpoint: number, state: boolean) {
    validateAddress(nodeId, endpoint);
    const node = this.root.peers.get(nodeId);
    if (!node || !node.lifecycle.isCommissioned) throw new RequestError(404, "Matter-Gerät nicht gefunden");
    if (!node.lifecycle.isConnected) throw new RequestError(503, "Matter-Gerät nicht erreichbar");
    if (!node.endpoints.has(endpoint)) throw new RequestError(404, "Endpoint nicht gefunden");
    const ep = node.endpoints.for(endpoint);
    if (!ep.behaviors.has(OnOffClient)) throw new RequestError(422, "Endpoint unterstützt On/Off nicht");
    if (this.busy.has(nodeId)) throw new RequestError(409, "Gerät bearbeitet bereits einen Auftrag");
    this.busy.add(nodeId);
    try {
      const commands = ep.commandsOf(OnOffClient);
      if (state) await commands.on(); else await commands.off();
      // No optimistic state write; list() reads the subscription-backed cache.
    } catch { throw new RequestError(502, "Matter-Schaltbefehl fehlgeschlagen"); }
    finally { this.busy.delete(nodeId); }
  }
  async remove(nodeId: string) {
    const node = this.root.peers.get(nodeId);
    if (!node || !node.lifecycle.isCommissioned) throw new RequestError(404, "Gerät nicht gefunden");
    if (!node.lifecycle.isConnected) throw new RequestError(503, "Gerät muss zur sicheren Entfernung erreichbar sein");
    if (this.busy.has(nodeId)) throw new RequestError(409, "Gerät bearbeitet bereits einen Auftrag");
    this.busy.add(nodeId);
    try { await node.decommission(); }
    catch { throw new RequestError(502, "Decommissioning fehlgeschlagen; Gerät bleibt registriert"); }
    finally { this.busy.delete(nodeId); }
  }
  async close() { await this.controller?.close(); this.controller = undefined; }
}
