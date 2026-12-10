import { isOwnedEntity, type Entity } from "@repo/contracts";
import { toSlug } from "../generate";
import { AUTH_API_PATH, AUTH_CONTRACT_FILE, CONTRACTS_DIR } from "./constants";
import type { ContractOptions, Endpoint, EndpointAccess, HttpMethod } from "./types";

function endpoint(method: HttpMethod, path: string, access: EndpointAccess, contractFile: string): Endpoint {
  return { method, path, access, contractFile };
}

export function entityContractFile(entity: Entity): string {
  return `${CONTRACTS_DIR}/${toSlug(entity.name)}.ts`;
}

export function entityEndpoints(entity: Entity, entities: readonly Entity[]): Endpoint[] {
  const base = `/api/${toSlug(entity.name)}`;
  const item = `${base}/[id]`;
  const file = entityContractFile(entity);
  if (!isOwnedEntity(entity, entities)) {
    return [endpoint("GET", base, "public", file), endpoint("POST", base, "public", file), endpoint("GET", item, "public", file)];
  }
  return [
    endpoint("GET", base, "owner", file),
    endpoint("POST", base, "owner", file),
    endpoint("GET", item, "owner", file),
    endpoint("PATCH", item, "owner", file),
    endpoint("DELETE", item, "owner", file),
  ];
}

export function authEndpoints(): Endpoint[] {
  const session = (method: HttpMethod, path: string) => endpoint(method, `${AUTH_API_PATH}/${path}`, "session", AUTH_CONTRACT_FILE);
  return [
    session("POST", "register"),
    session("POST", "login"),
    session("POST", "logout"),
    session("GET", "me"),
    session("PATCH", "me"),
    session("POST", "password"),
  ];
}

export function endpointManifest(entities: readonly Entity[], options: ContractOptions): Endpoint[] {
  const auth = options.auth === "agent" ? authEndpoints() : [];
  return [...auth, ...entities.flatMap((entity) => entityEndpoints(entity, entities))];
}
