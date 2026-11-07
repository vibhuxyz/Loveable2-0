import { describe, expect, it } from "bun:test";
import { resolveBrowserMode } from "../src/controller/browser-mode";
import { checkNavigation, checkSubresource, isInternalHost, normalizeOrigins } from "../src/controller/origin-policy";
import { describeValue, isSensitiveField, redactUrl } from "../src/controller/redact";
import { parseRef } from "../src/controller/refs";
import { boundedScrollAmount } from "../src/controller/scroll";

const ALLOWED = normalizeOrigins(["http://127.0.0.1:4100/"]);

describe("origin policy", () => {
  it("allows only the authorized origin for navigation", () => {
    expect(checkNavigation("http://127.0.0.1:4100/shop", ALLOWED).allow).toBe(true);
    expect(checkNavigation("https://example.com/", ALLOWED).allow).toBe(false);
    expect(checkNavigation("file:///etc/passwd", ALLOWED).allow).toBe(false);
    expect(checkNavigation("javascript:alert(1)", ALLOWED).allow).toBe(false);
    expect(checkNavigation("not a url", ALLOWED).allow).toBe(false);
  });

  it("blocks internal addresses as subresources but lets public CDNs load", () => {
    expect(checkSubresource("http://169.254.169.254/latest/meta-data", ALLOWED).allow).toBe(false);
    expect(checkSubresource("http://10.0.0.5/x.png", ALLOWED).allow).toBe(false);
    expect(checkSubresource("http://localhost:5432/", ALLOWED).allow).toBe(false);
    expect(checkSubresource("http://127.0.0.1:9999/", ALLOWED).allow).toBe(false);
    expect(checkSubresource("http://127.0.0.1:4100/api", ALLOWED).allow).toBe(true);
    expect(checkSubresource("https://cdn.example.com/a.js", ALLOWED).allow).toBe(true);
    expect(checkSubresource("data:image/png;base64,AAAA", ALLOWED).allow).toBe(true);
    expect(checkSubresource("file:///etc/hosts", ALLOWED).allow).toBe(false);
  });

  it("recognizes internal hosts", () => {
    for (const host of ["localhost", "app.localhost", "172.16.0.1", "172.31.255.1", "192.168.1.1", "[::1]", "fd00::1", "::ffff:10.0.0.1", "db.internal"]) {
      expect(isInternalHost(host)).toBe(true);
    }
    for (const host of ["example.com", "172.32.0.1", "8.8.8.8", "169.253.0.1"]) expect(isInternalHost(host)).toBe(false);
  });
});

describe("redaction", () => {
  it("treats password-like fields as sensitive and hides their values", () => {
    expect(isSensitiveField({ inputType: "password", name: "", label: "" })).toBe(true);
    expect(isSensitiveField({ inputType: "text", name: "card_number", label: "" })).toBe(true);
    expect(isSensitiveField({ inputType: "email", name: "email", label: "Email" })).toBe(false);
    expect(describeValue("hunter2", true)).toBe("[redacted]");
    expect(describeValue("a@b.co", false)).toBe("a@b.co");
  });

  it("drops secret query values from urls", () => {
    expect(redactUrl("http://x.test/a?token=abc&page=2")).toBe("http://x.test/a?token=[redacted]&page");
    expect(redactUrl("http://x.test/a")).toBe("http://x.test/a");
  });
});

describe("refs and scrolling", () => {
  it("parses refs with or without brackets and rejects selectors", () => {
    expect(parseRef("[3.12]")).toEqual({ ok: true, generation: 3 });
    expect(parseRef("3.12")).toEqual({ ok: true, generation: 3 });
    expect(parseRef('a"] , [x')).toEqual({ ok: false });
    expect(parseRef("button.primary")).toEqual({ ok: false });
  });

  it("bounds scroll amounts", () => {
    expect(boundedScrollAmount(undefined)).toBe(600);
    expect(boundedScrollAmount(999_999)).toBe(5_000);
    expect(boundedScrollAmount(-50)).toBe(50);
    expect(boundedScrollAmount(Number.NaN)).toBe(600);
  });
});

describe("browser mode", () => {
  it("stays headless unless explicitly headed", () => {
    expect(resolveBrowserMode({ env: {}, platform: "darwin" })).toEqual({ isHeaded: false, slowMoMs: 0 });
  });

  it("goes headed when requested on a machine with a display", () => {
    expect(resolveBrowserMode({ env: { BROWSER_HEADED: "true" }, platform: "darwin" })).toEqual({ isHeaded: true, slowMoMs: 150 });
    expect(resolveBrowserMode({ env: { BROWSER_HEADED: "true", BROWSER_SLOW_MO_MS: "400" }, platform: "linux" }).isHeaded).toBe(false);
    expect(resolveBrowserMode({ env: { BROWSER_HEADED: "true", BROWSER_SLOW_MO_MS: "400", DISPLAY: ":0" }, platform: "linux" })).toEqual({ isHeaded: true, slowMoMs: 400 });
  });

  it("falls back to headless in CI and without a display, saying why", () => {
    const ci = resolveBrowserMode({ env: { BROWSER_HEADED: "true", CI: "true" }, platform: "darwin" });
    expect(ci.isHeaded).toBe(false);
    expect(ci.note).toContain("CI");
    expect(resolveBrowserMode({ env: { BROWSER_HEADED: "true" }, platform: "linux" }).note).toContain("no display");
  });
});
