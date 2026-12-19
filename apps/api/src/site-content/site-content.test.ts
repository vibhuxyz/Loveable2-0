import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { parseAdminEmails } from "./admin-guard";
import { signSiteUpload } from "./upload-signature";

describe("parseAdminEmails", () => {
  test("splits, trims and lowercases", () => {
    expect([...parseAdminEmails(" A@x.com, b@Y.com ,,")]).toEqual(["a@x.com", "b@y.com"]);
  });
  test("empty or missing yields no admins", () => {
    expect(parseAdminEmails(undefined).size).toBe(0);
    expect(parseAdminEmails("").size).toBe(0);
  });
});

describe("signSiteUpload", () => {
  test("signs folder and timestamp with the secret", () => {
    const result = signSiteUpload({ cloudName: "c", apiKey: "k", apiSecret: "s", nowSeconds: 1000 });
    const expected = createHash("sha1").update("folder=appwright/site&timestamp=1000s").digest("hex");
    expect(result.signature).toBe(expected);
    expect(result.apiKey).toBe("k");
  });
});
