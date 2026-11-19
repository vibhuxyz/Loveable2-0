import { CHECK_REQUEST_TIMEOUT_MS } from "../constants";

export interface HttpResponse {
  readonly status: number;
  readonly text: string;
  readonly json: unknown;
}

export interface HttpRequestInput {
  readonly method: string;
  readonly path: string;
  readonly json?: unknown;
  readonly form?: FormData;
}

export interface HttpSession {
  request(input: HttpRequestInput): Promise<HttpResponse>;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function createHttpSession(baseUrl: string): HttpSession {
  const cookies = new Map<string, string>();
  const origin = new URL(baseUrl).origin;
  return {
    async request({ method, path, json, form }) {
      const headers: Record<string, string> = { origin };
      if (cookies.size > 0) headers.cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
      if (json !== undefined) headers["content-type"] = "application/json";
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(CHECK_REQUEST_TIMEOUT_MS),
        ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
        ...(form ? { body: form } : {}),
      });
      for (const line of response.headers.getSetCookie()) {
        const [pair] = line.split(";");
        const separator = pair?.indexOf("=") ?? -1;
        if (pair && separator > 0) cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
      }
      const text = await response.text();
      return { status: response.status, text, json: parseJson(text) };
    },
  };
}
