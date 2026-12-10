import type { Entity } from "@repo/contracts";
import type { GeneratedFile } from "../generate";
import { AUTH_CONTRACT_SOURCE } from "./auth-contract-source";
import { AUTH_CONTRACT_FILE, ENDPOINTS_CONTRACT_FILE, HTTP_CONTRACT_FILE } from "./constants";
import { entityContractFile, endpointManifest } from "./endpoint-manifest";
import { entityContractSource } from "./entity-contract-source";
import { HTTP_CONTRACT_SOURCE } from "./http-source";
import { endpointsContractSource } from "./manifest-source";
import type { ContractOptions } from "./types";

export function contractFiles(entities: readonly Entity[], options: ContractOptions): GeneratedFile[] {
  const auth = options.auth === "agent" ? [{ path: AUTH_CONTRACT_FILE, content: AUTH_CONTRACT_SOURCE }] : [];
  const perEntity = entities.map((entity) => ({ path: entityContractFile(entity), content: entityContractSource(entity, entities) }));
  return [
    { path: HTTP_CONTRACT_FILE, content: HTTP_CONTRACT_SOURCE },
    ...auth,
    ...perEntity,
    { path: ENDPOINTS_CONTRACT_FILE, content: endpointsContractSource(endpointManifest(entities, options)) },
  ];
}
