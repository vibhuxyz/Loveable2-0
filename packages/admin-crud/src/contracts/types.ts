export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

export type EndpointAccess = "public" | "owner" | "session";

export type AuthSource = "agent" | "module" | "none";

export interface Endpoint {
  readonly method: HttpMethod;
  readonly path: string;
  readonly access: EndpointAccess;
  readonly contractFile: string;
}

export interface ContractOptions {
  readonly auth: AuthSource;
}
