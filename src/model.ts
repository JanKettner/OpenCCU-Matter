export interface SwitchEndpoint {
  nodeId: string;
  endpoint: number;
  name: string;
  online: boolean;
  state: boolean | null;
}

export interface MatterBackend {
  start(): Promise<void>;
  list(): SwitchEndpoint[];
  commission(code: string): Promise<string>;
  setState(nodeId: string, endpoint: number, state: boolean): Promise<void>;
  remove(nodeId: string): Promise<void>;
  close(): Promise<void>;
}

export class RequestError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

export const NODE_ID = /^[a-z][a-z0-9-]{0,62}$/;
export function validateAddress(nodeId: string, endpoint: number) {
  if (!NODE_ID.test(nodeId) || !Number.isInteger(endpoint) || endpoint < 1 || endpoint > 65534)
    throw new RequestError(400, "Ungültige Geräteadresse");
}
export function normalizeCode(raw: unknown) {
  if (typeof raw !== "string") throw new RequestError(400, "Einrichtungscode erforderlich");
  const code = raw.trim();
  if (/^MT:[0-9A-Z.\-]{8,200}$/.test(code)) return code;
  const manual = code.replace(/[ -]/g, "");
  if (/^(?:\d{11}|\d{21})$/.test(manual)) return manual;
  throw new RequestError(400, "Matter-Code muss MT: oder 11/21 Ziffern enthalten");
}
export function topicFor(nodeId: string, endpoint: number, suffix: "set" | "state" | "online") {
  validateAddress(nodeId, endpoint);
  return `openccu-matter/${nodeId}/${endpoint}/${suffix}`;
}
export function parseCommand(topic: string, payload: string, retained: boolean) {
  if (retained) return null;
  const match = /^openccu-matter\/([a-z][a-z0-9-]{0,62})\/(\d{1,5})\/set$/.exec(topic);
  if (!match || (payload !== "true" && payload !== "false")) return null;
  const nodeId = match[1]!, endpoint = Number(match[2]);
  if (endpoint < 1 || endpoint > 65534 || String(endpoint) !== match[2]) return null;
  return {nodeId, endpoint, state: payload === "true"};
}
