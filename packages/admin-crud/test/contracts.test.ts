import { describe, expect, it } from "bun:test";
import type { Entity } from "@repo/contracts";
import { collectionRouteSource, contractFiles, endpointManifest, ownedCollectionRouteSource, ownedItemRouteSource } from "../src";

const TODO: Entity = { name: "Todo", fields: [{ name: "title", type: "String", required: true, unique: false }], relations: ["User"] };
const USER: Entity = { name: "User", fields: [{ name: "email", type: "String", required: true, unique: true }], relations: ["Todo"] };
const ENTITIES = [TODO, USER];

function fileOf(path: string): string {
  const file = contractFiles(ENTITIES, { auth: "agent" }).find((candidate) => candidate.path === path);
  if (!file) throw new Error(`missing ${path}`);
  return file.content;
}

describe("endpointManifest", () => {
  it("lists auth routes, full CRUD for owned entities and read/create for public ones", () => {
    const lines = endpointManifest(ENTITIES, { auth: "agent" }).map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(lines).toContain("POST /api/auth/login");
    expect(lines).toContain("DELETE /api/todo/[id]");
    expect(lines).toContain("GET /api/user/[id]");
    expect(lines).not.toContain("DELETE /api/user/[id]");
  });

  it("leaves auth routes out when the app has no agent-written auth", () => {
    const paths = endpointManifest(ENTITIES, { auth: "module" }).map((endpoint) => endpoint.path);
    expect(paths.some((path) => path.startsWith("/api/auth"))).toBe(false);
  });
});

describe("contractFiles", () => {
  it("writes a typed client that matches the routes that exist", () => {
    const todo = fileOf("src/contracts/todo.ts");
    expect(todo).toContain("export const todoApi");
    expect(todo).toContain("remove: (id: string");
    expect(todo).not.toContain("ownerId");
    expect(todo).toContain("  id: z.string(),");
    expect(fileOf("src/contracts/user.ts")).not.toContain("remove:");
  });

  it("writes the auth contract only for agent-written auth", () => {
    expect(fileOf("src/contracts/auth.ts")).toContain("export const authApi");
    expect(contractFiles(ENTITIES, { auth: "none" }).some((file) => file.path === "src/contracts/auth.ts")).toBe(false);
  });
});

describe("routes built on the contract", () => {
  it("import their schemas instead of defining them", () => {
    const collection = ownedCollectionRouteSource(TODO, { schemaSource: "contract" });
    expect(collection).toContain('import { TodoInput } from "@/contracts/todo";');
    expect(collection).not.toContain("z.object(");
    expect(ownedItemRouteSource(TODO, { schemaSource: "contract" })).toContain('import { TodoUpdate } from "@/contracts/todo";');
    expect(collectionRouteSource(USER, { schemaSource: "contract" })).toContain('import { UserInput } from "@/contracts/user";');
  });

  it("keep inline schemas by default", () => {
    expect(collectionRouteSource(USER)).toContain("const UserInput = z.object(");
  });
});
