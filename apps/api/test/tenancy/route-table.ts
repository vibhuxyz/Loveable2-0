export interface RouteDefinition {
  readonly method: "get" | "post" | "put" | "patch" | "delete";
  readonly path: string;
  readonly source: string;
}

const ROUTE_PATTERN = /\b(\w+)\.(get|post|put|patch|delete)\(\s*(["'`])(\/[^"'`]*)\3/g;
const RECEIVER_PREFIXES: Readonly<Record<string, string>> = { streamAuthed: "/stream" };
const PUBLIC_RECEIVERS: ReadonlySet<string> = new Set(["vercelCallbackRouter", "usageDrainRouter", "oauthRouter"]);

export function parseRoutes(sourceText: string, source: string): RouteDefinition[] {
  const routes: RouteDefinition[] = [];
  for (const match of sourceText.matchAll(ROUTE_PATTERN)) {
    const receiver = match[1] ?? "";
    const method = match[2] as RouteDefinition["method"];
    const path = match[4] ?? "";
    if (PUBLIC_RECEIVERS.has(receiver)) continue;
    routes.push({ method, path: `${RECEIVER_PREFIXES[receiver] ?? ""}${path}`, source });
  }
  return routes;
}

export function hasParameter(route: RouteDefinition): boolean {
  return route.path.includes(":");
}
