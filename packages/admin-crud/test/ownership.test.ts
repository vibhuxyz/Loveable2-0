import type { Entity } from "@repo/contracts";
import { describe, expect, it } from "bun:test";
import { generateModelFile, ownedCollectionRouteSource, ownedItemRouteSource, ownerModuleFile } from "../src";

const TODO: Entity = {
  name: "Todo",
  fields: [
    { name: "title", type: "String", required: true, unique: false },
    { name: "ownerId", type: "String", required: false, unique: false },
  ],
  relations: ["User"],
};

describe("owned models", () => {
  it("adds one indexed owner field and hides it from JSON", () => {
    const content = generateModelFile(TODO, { hasOwner: true }).content;
    expect(content.match(/ownerId:/g)?.length).toBe(1);
    expect(content).toContain("ownerId: { type: String, required: false, index: true }");
    expect(content).toContain('key !== "ownerId"');
  });

  it("leaves models without an owner unchanged", () => {
    const content = generateModelFile(TODO).content;
    expect(content).not.toContain("index: true");
    expect(content).not.toContain('key !== "ownerId"');
  });
});

describe("owned routes", () => {
  it("filters every read and write by the current owner and never takes the owner from the client", () => {
    const collection = ownedCollectionRouteSource(TODO);
    const item = ownedItemRouteSource(TODO);
    expect(collection).toContain("Todo.find({ ownerId })");
    expect(collection).toContain("Todo.create({ ...parsed.data, ownerId })");
    expect(collection).not.toContain("ownerId: z.");
    expect(item).not.toContain("ownerId: z.");
    expect(item).not.toContain("findById(");
    expect(item).toContain("findOneAndDelete({ _id: id, ownerId: await currentOwnerId() })");
  });
});

describe("owner module", () => {
  it("moves guest items into the account only when the app has sign-in", () => {
    const withAuth = ownerModuleFile({ ownedEntities: [TODO], hasAuth: true }).content;
    const guestOnly = ownerModuleFile({ ownedEntities: [TODO], hasAuth: false }).content;
    expect(withAuth).toContain('import { getSessionUserId } from "@/auth";');
    expect(withAuth).toContain("Todo.updateMany({ ownerId: fromOwnerId }, { ownerId: toOwnerId })");
    expect(guestOnly).not.toContain("@/auth");
    expect(guestOnly).not.toContain("USER_PREFIX");
    expect(guestOnly).toContain("httpOnly: true");
  });
});
