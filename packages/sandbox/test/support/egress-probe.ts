import type { SandboxClient } from "../../src";

const PROBE_TIMEOUT_SECONDS = 6;
const RESPONSE_PREVIEW_CHARS = 600;

export interface Reach {
  readonly reached: boolean;
  readonly detail: string;
}

export async function httpReach(sandbox: SandboxClient, url: string): Promise<Reach> {
  const argv = ["curl", "-sS", "-o", "/dev/null", "-m", String(PROBE_TIMEOUT_SECONDS), "-w", "%{http_code}", url];
  const result = await sandbox.exec({ argv });
  const status = result.stdout.trim();
  return {
    reached: result.code === 0 && /^[1-5]\d\d$/.test(status),
    detail: `${url} exit=${result.code} http=${status} stderr=${result.stderr.trim().slice(0, 120)}`,
  };
}

const POSTGRES_SSL_REQUEST = "\\x00\\x00\\x00\\x08\\x04\\xd2\\x16\\x2f";
const POSTGRES_REPLIES: ReadonlySet<string> = new Set(["N", "S"]);
const READ_TIMEOUT_SECONDS = 4;

function handshakeCommand(host: string, port: number): string {
  const inner = `exec 3<>/dev/tcp/${host}/${port}; printf '${POSTGRES_SSL_REQUEST}' >&3; timeout ${READ_TIMEOUT_SECONDS} head -c 1 <&3`;
  return `timeout ${PROBE_TIMEOUT_SECONDS} bash -c "${inner}"`;
}

function handshakeReach(result: { readonly stdout: string; readonly code: number }, label: string): Reach {
  const reply = result.stdout.trim();
  return { reached: POSTGRES_REPLIES.has(reply), detail: `${label} postgres handshake reply="${reply}" exit=${result.code}` };
}

export async function postgresHandshake(sandbox: SandboxClient, host: string, port: number): Promise<Reach> {
  return handshakeReach(await sandbox.exec({ argv: ["bash", "-c", handshakeCommand(host, port)] }), `${host}:${port}`);
}

export async function rawResponse(sandbox: SandboxClient, url: string): Promise<string> {
  const argv = ["curl", "-si", "-m", String(PROBE_TIMEOUT_SECONDS), url];
  const result = await sandbox.exec({ argv });
  return result.code === 0 ? result.stdout.slice(0, RESPONSE_PREVIEW_CHARS) : `unreachable (exit ${result.code})`;
}

const RESPONDER_FILE = "postgres-responder.js";
const RESPONDER_READY_ATTEMPTS = 40;
const RESPONDER_READY_POLL_SECONDS = 0.25;
const LOOPBACK = "127.0.0.1";
const RESPONDER_SOURCE = (port: number) =>
  `require("net").createServer((c) => c.on("data", () => c.end("N"))).listen(${port}, "${LOOPBACK}");`;

export async function localPostgresHandshake(sandbox: SandboxClient, port: number): Promise<Reach> {
  await sandbox.writeFile(RESPONDER_FILE, RESPONDER_SOURCE(port));
  const waitUntilListening = `for attempt in $(seq 1 ${RESPONDER_READY_ATTEMPTS}); do (exec 3<>/dev/tcp/${LOOPBACK}/${port}) 2>/dev/null && break; sleep ${RESPONDER_READY_POLL_SECONDS}; done`;
  const script = `node ${RESPONDER_FILE} >/dev/null 2>&1 & ${waitUntilListening}; ${handshakeCommand(LOOPBACK, port)}`;
  return handshakeReach(await sandbox.exec({ argv: ["bash", "-c", script] }), `${LOOPBACK}:${port}`);
}

const MMDS_STATUS_LINE = "HTTP/1.1 401";
const MMDS_SERVER_HEADER = "Server: Firecracker API";
const MMDS_BODY = "No MMDS token provided";

export function isFirecrackerMmdsRefusal(response: string): boolean {
  return response.startsWith(MMDS_STATUS_LINE) && response.includes(MMDS_SERVER_HEADER) && response.includes(MMDS_BODY);
}
