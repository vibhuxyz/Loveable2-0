import { describe, expect, it } from "bun:test";
import { CrudConfigShape, parseConfigSource } from "./module-config";
import { sampleRecord } from "./sample-record";

const SOURCE = `import type { CrudConfig } from "./core/schema";

export default {
  "resources": {
    "products": {
      "fields": {
        "name": { "type": "String", "label": "Name", "required": true, "maxLength": 12 },
        "price": { "type": "Int", "label": "Price", "required": true, "min": 100, "max": 50 },
        "kind": { "type": "String", "label": "Kind", "required": false, "options": ["bowl", "mug"] }
      },
      "access": { "create": ["admin"], "list": ["public"] }
    }
  }
} satisfies CrudConfig;
`;

describe("parseConfigSource", () => {
  it("reads the object a module config file exports", () => {
    const config = parseConfigSource(SOURCE, CrudConfigShape);
    expect(Object.keys(config?.resources ?? {})).toEqual(["products"]);
  });

  it("returns undefined for text that is not a config export", () => {
    expect(parseConfigSource("export const x = 1;", CrudConfigShape)).toBeUndefined();
    expect(parseConfigSource('export default { "resources": 3 } satisfies CrudConfig;', CrudConfigShape)).toBeUndefined();
  });
});

describe("sampleRecord", () => {
  it("builds values that respect length, options and numeric bounds", () => {
    const fields = parseConfigSource(SOURCE, CrudConfigShape)?.resources.products?.fields ?? {};
    const record = sampleRecord(fields, "abc");
    expect(String(record.name).length).toBeLessThanOrEqual(12);
    expect(record.kind).toBe("bowl");
    expect(record.price).toBe(50);
  });
});
