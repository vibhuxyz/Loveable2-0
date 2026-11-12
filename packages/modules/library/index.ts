import type { ModuleDefinition } from "../src/definition";
import { authDefinition } from "./auth/definition";
import { crudDefinition } from "./crud/definition";
import { imagesDefinition } from "./images/definition";
import { paymentsDefinition } from "./payments/definition";
import { rbacDefinition } from "./rbac/definition";

export const MODULE_DEFINITIONS: readonly ModuleDefinition[] = [authDefinition, rbacDefinition, crudDefinition, paymentsDefinition, imagesDefinition];
