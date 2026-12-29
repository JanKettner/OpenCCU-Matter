import mqtt, { type MqttClient } from "mqtt";
import { type MatterBackend, type SwitchEndpoint, parseCommand, topicFor } from "./model.js";

export interface BrokerOptions { url: string; username?: string; password?: string }
export class MqttBridge {
  private client?: MqttClient;
  private sent = new Map<string, string>();
  private timer?: ReturnType<typeof setInterval>;
  private known = new Map<string, SwitchEndpoint>();
  private stopping = false;
  constructor(private readonly backend: MatterBackend, private readonly options: BrokerOptions) {}
  get connected() { return this.client?.connected === true; }
  start() {
    const options = this.options;
    this.client = mqtt.connect(options.url, {
      username: options.username, password: options.password,
      clean: true, reconnectPeriod: 3000, connectTimeout: 5000,
      queueQoSZero: false, resubscribe: false,
      will: {topic:"openccu-matter/controller/online",payload:"false",retain:true,qos:1}
    });
    this.client.on("error", () => { console.warn("MQTT nicht erreichbar"); });
    this.client.on("connect", () => {
      if (this.stopping) return;
      this.sent.clear();
      this.client!.subscribe("openccu-matter/+/+/set", {qos:0}, err => {
        if (err) console.warn("MQTT-Abonnement fehlgeschlagen");
      });
      this.publish("openccu-matter/controller/online", "true");
      this.safeSync();
    });
    this.client.on("message", (topic, body, packet) => {
      if (this.stopping || !this.connected) return;
      const command = parseCommand(topic, body.toString("utf8"), packet.retain);
      if (!command) return;
      void this.backend.setState(command.nodeId, command.endpoint, command.state)
        .then(() => this.safeSync()).catch(() => console.warn("MQTT-Schaltbefehl nicht ausgeführt"));
    });
    this.timer = setInterval(() => this.safeSync(), 1000);
  }
  private publish(topic: string, payload: string) {
    if (!this.connected || this.sent.get(topic) === payload) return;
    this.sent.set(topic,payload);
    this.client!.publish(topic,payload,{retain:true,qos:1},err => {
      if (err && this.sent.get(topic) === payload) this.sent.delete(topic);
    });
  }
  private safeSync() {
    try { this.sync(); } catch { console.warn("MQTT-Statusabgleich fehlgeschlagen"); }
  }
  private sync() {
    if (!this.connected || this.stopping) return;
    const current = new Map(this.backend.list().map(e => [`${e.nodeId}/${e.endpoint}`,e]));
    for (const [key,e] of this.known) {
      if (!current.has(key)) {
        this.publish(topicFor(e.nodeId,e.endpoint,"online"),"false");
        this.publish(topicFor(e.nodeId,e.endpoint,"state"),"");
      }
    }
    for (const e of current.values()) {
      this.publish(topicFor(e.nodeId,e.endpoint,"online"),String(e.online));
      this.publish(topicFor(e.nodeId,e.endpoint,"state"),e.online && e.state !== null ? String(e.state) : "");
    }
    this.known = current;
  }
  async close() {
    this.stopping = true;
    clearInterval(this.timer);
    if (!this.client) return;
    if (this.connected) {
      this.publish("openccu-matter/controller/online","false");
      for (const e of this.known.values()) {
        this.publish(topicFor(e.nodeId,e.endpoint,"online"),"false");
        this.publish(topicFor(e.nodeId,e.endpoint,"state"),"");
      }
    }
    await Promise.race([this.client.endAsync(false),new Promise<void>(resolve => setTimeout(resolve,3000))]);
    if (this.client.connected) this.client.end(true);
  }
}
