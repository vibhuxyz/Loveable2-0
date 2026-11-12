import type { ModuleDefinition } from "../../src/definition";
import { CrudConfigSchema } from "./core/schema";

export const crudDefinition: ModuleDefinition = {
  manifest: {
    id: "crud",
    version: "1.1.0",
    title: "Resources with access rules",
    requires: ["rbac"],
    provides: {
      models: [],
      routes: ["/api/crud/[resource]", "/api/crud/[resource]/[id]", "/admin/[resource]", "/admin/[resource]/new", "/admin/[resource]/[id]"],
      components: ["ResourceTable", "ResourceForm"],
      envVars: [],
      tests: ["crud.access.test.ts"],
    },
    hooks: ["onRecordCreated", "onRecordUpdated", "onRecordDeleted"],
  },
  settingsSchema: CrudConfigSchema,
  hooksTypeName: "CrudHooks",
  dependencies: {},
};
