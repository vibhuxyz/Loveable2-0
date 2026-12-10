import { describe, expect, it } from "bun:test";
import { MongoClient } from "mongodb";
import { probeDatabase } from "../src/app-database-probe";

const BASE_URI = process.env.MONGO_DB_PROJECT_DATABASE ?? "mongodb://localhost:27017";

describe("probeDatabase", () => {
  it("reports collections with counts and cleans up its probe document", async () => {
    const uri = `${BASE_URI.replace(/\/$/, "")}/aw_probe_test_${Date.now()}`;
    const client = new MongoClient(uri);
    await client.connect();
    await client.db().collection("todos").insertMany([{ title: "a" }, { title: "b" }]);
    try {
      const probe = await probeDatabase(uri, new Date());
      expect(probe).toMatchObject({ kind: "reachable", writeProbe: "passed", collections: [{ name: "todos", count: 2 }] });
      expect(await client.db().collection("_appwright_probe").countDocuments()).toBe(0);
    } finally {
      await client.db().collection("todos").drop();
      await client.close();
    }
  });

  it("reports an unreachable database without echoing credentials", async () => {
    const probe = await probeDatabase("mongodb://admin:hunter22-secret@127.0.0.1:1/app?serverSelectionTimeoutMS=200", new Date());
    expect(probe.kind).toBe("unreachable");
    expect(JSON.stringify(probe)).not.toContain("hunter22-secret");
  }, 15_000);
});
