import { describe, expect, it } from "bun:test";
import { normalizeHostname } from "../src/hosting";

function hostname(input: string): string | null {
  const result = normalizeHostname(input);
  return result.ok ? result.hostname : null;
}

describe("custom domain hostname", () => {
  it("normalises case, scheme and the trailing dot", () => {
    expect(hostname("  Shop.Example.COM. ")).toBe("shop.example.com");
    expect(hostname("https://www.example.com")).toBe("www.example.com");
  });

  it("converts international names to punycode", () => {
    expect(hostname("bücher.example")).toBe("xn--bcher-kva.example");
  });

  it("rejects paths, ports, bare names, IPs and bad labels", () => {
    for (const input of ["example.com/shop", "example.com:8080", "localhost", "127.0.0.1", "-bad.example.com", "a..b.com", "under_score.example.com", ""]) {
      expect(hostname(input)).toBeNull();
    }
  });

  it("rejects platform and private suffixes", () => {
    expect(hostname("my-app.vercel.app")).toBeNull();
    expect(hostname("printer.local")).toBeNull();
  });

  it("rejects names longer than DNS allows", () => {
    expect(hostname(`${"a".repeat(64)}.example.com`)).toBeNull();
    expect(hostname(`${"a.".repeat(130)}com`)).toBeNull();
  });
});
