import { describe, expect, it } from "bun:test";
import { redactSecrets } from "../src/redact-secrets";

describe("redactSecrets", () => {
  it("removes env values, auth headers, bearer tokens, URI credentials and JSON secret fields", () => {
    const text = [
      "connecting with s3cr3t-value-123",
      "Authorization: Bearer abc.def.ghi",
      "set-cookie: session=xyz; HttpOnly",
      "mongodb://admin:hunter22@db:27017/app",
      '{"password":"letmein","name":"ok"}',
      "token Bearer zzzzzzzzzzzz in text",
    ].join("\n");
    const redacted = redactSecrets(text, ["s3cr3t-value-123", "short"]);
    for (const secret of ["s3cr3t-value-123", "abc.def.ghi", "session=xyz", "hunter22", "letmein", "zzzzzzzzzzzz"]) {
      expect(redacted).not.toContain(secret);
    }
    expect(redacted).toContain('"name":"ok"');
    expect(redacted).toContain("mongodb://[redacted]@db:27017/app");
  });

  it("leaves values shorter than the minimum alone so common words are not erased", () => {
    expect(redactSecrets("the dev server", ["dev"])).toBe("the dev server");
  });
});
