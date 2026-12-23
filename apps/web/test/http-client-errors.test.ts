import { afterEach, describe, expect, test } from "bun:test";
import { httpClient } from "../src/shared/lib/httpClient";

const originalFetch = globalThis.fetch;
const originalStorage = globalThis.localStorage;

function stubFetch(respond: () => Promise<Response>) {
  globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} } as unknown as Storage;
  globalThis.fetch = respond as unknown as typeof fetch;
}

function unauthorizedFrom(url: string): Promise<Response> {
  const response = Response.json({ error: "Invalid email or password." }, { status: 401 });
  Object.defineProperty(response, "url", { value: url });
  return Promise.resolve(response);
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.localStorage = originalStorage;
});

describe("httpClient errors", () => {
  test("shows the server message when sign-in is rejected", async () => {
    stubFetch(() => unauthorizedFrom("http://localhost:3001/auth/login"));
    await expect(httpClient.post("/auth/login", {})).rejects.toThrow("Invalid email or password.");
  });

  test("says the server is unreachable when the request cannot be sent", async () => {
    stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(httpClient.get("/auth/me")).rejects.toThrow("Cannot reach the server");
  });

  test("lets an aborted request through unchanged", async () => {
    stubFetch(() => Promise.reject(new DOMException("Aborted", "AbortError")));
    await expect(httpClient.get("/auth/me")).rejects.toMatchObject({ name: "AbortError" });
  });
});
