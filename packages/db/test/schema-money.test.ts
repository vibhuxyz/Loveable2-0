import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SCHEMA_PATH = resolve(import.meta.dirname, "../prisma/schema.prisma");
const MONEY_FIELD_NAME = /(cost|budget|credit|spent|spend|price|amount|balance|usd|cents)/i;
const FLOAT_FIELD = /^\s*(\w+)\s+Float\b/;
const MODEL_START = /^model\s+(\w+)\s*\{/;

function floatMoneyFields(schema: string): string[] {
  const offenders: string[] = [];
  let model = "";
  for (const line of schema.split(/\r?\n/)) {
    const started = MODEL_START.exec(line);
    if (started) model = started[1] ?? "";
    const field = FLOAT_FIELD.exec(line)?.[1];
    if (field !== undefined && MONEY_FIELD_NAME.test(field)) offenders.push(`${model}.${field}`);
  }
  return offenders;
}

describe("schema money columns", () => {
  it("has no Float in any money column", () => {
    expect(floatMoneyFields(readFileSync(SCHEMA_PATH, "utf8"))).toEqual([]);
  });

  it("the guard catches a float money column", () => {
    const schema = "model Run {\n  id String\n  budgetUsd Float\n}\n";
    expect(floatMoneyFields(schema)).toEqual(["Run.budgetUsd"]);
  });

  it("the guard leaves non-money floats alone", () => {
    expect(floatMoneyFields("model Probe {\n  ratio Float\n}\n")).toEqual([]);
  });
});
