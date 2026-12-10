import { CHECK_REQUEST_TIMEOUT_MS } from "../constants";

export interface HttpResponse {
  readonly status: number;
  readonly text: string;
  readonly json: unknown;
  readonly location: string | null;
}

export interface HttpRequestInput {
  readonly method: string;
  readonly path: string;
  readonly json?: unknown;
  readonly form?: FormData;
}

export interface HttpSession {
  request(input: HttpRequestInput): Promise<HttpResponse>;
  cookies(): ReadonlyMap<string, string>;
}

export interface HttpSessionOptions {
  readonly cookies?: ReadonlyMap<string, string>;
  readonly onResponse?: (entry: { readonly method: string; readonly path: string; readonly status: number }) => void;
}

function parseJson(text: string): unknown {
  if (text.trim().length === 0) return undefined;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

function storeCookies(cookies: Map<string, string>, response: Response): void {
  for (const line of response.headers.getSetCookie()) {
    const match = /^([^=;\s]+)=([^;]*)/.exec(line);
    const name = match?.[1];
    if (name) cookies.set(name, match?.[2] ?? "");
  }
}

export function createHttpSession(baseUrl: string, options: HttpSessionOptions = {}): HttpSession {
  const cookies = new Map<string, string>(options.cookies ?? []);
  const origin = new URL(baseUrl).origin;
  return {
    cookies: () => new Map(cookies),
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
      storeCookies(cookies, response);
      options.onResponse?.({ method, path, status: response.status });
      const text = await response.text();
      return { status: response.status, text, json: parseJson(text), location: response.headers.get("location") };
    },
  };
}
