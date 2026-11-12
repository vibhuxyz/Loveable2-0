import type { ModuleDefinition } from "../../src/definition";
import { RbacConfigSchema } from "./core/schema";

export const rbacDefinition: ModuleDefinition = {
  manifest: {
    id: "rbac",
    version: "1.1.0",
    title: "Roles and permissions",
    requires: ["auth"],
    provides: {
      models: [],
      routes: ["/403"],
      components: ["ForbiddenPage"],
      envVars: [],
      tests: ["rbac.access.test.ts"],
    },
    hooks: ["canAccess"],
  },
  settingsSchema: RbacConfigSchema,
  hooksTypeName: "RbacHooks",
  dependencies: {},
};
