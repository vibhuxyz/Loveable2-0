import { OWNER_FIELD, isOwnedEntity, type Entity } from "@repo/contracts";
import { toSlug, zodObjectBody } from "../generate";

function apiName(entity: Entity): string {
  return `${entity.name.charAt(0).toLowerCase()}${entity.name.slice(1)}Api`;
}

function schemaLines(entity: Entity): string {
  const name = entity.name;
  const fields = zodObjectBody(entity.fields.filter((field) => field.name !== OWNER_FIELD));
  return `export const ${name}Input = z.object({
${fields}
});
export type ${name}Input = z.infer<typeof ${name}Input>;

export const ${name}Item = z.looseObject({
  ...${name}Input.shape,
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ${name}Item = z.infer<typeof ${name}Item>;

export const ${name}List = z.object({ items: z.array(${name}Item) });`;
}

function readClient(entity: Entity): string {
  const name = entity.name;
  return `  list: async (signal?: AbortSignal): Promise<ApiResult<${name}Item[]>> => {
    const result = await requestJson(BASE_PATH, ${name}List, { signal });
    return result.ok ? { ok: true, data: result.data.items } : result;
  },
  get: (id: string, signal?: AbortSignal): Promise<ApiResult<${name}Item>> =>
    requestJson(\`\${BASE_PATH}/\${encodeURIComponent(id)}\`, ${name}Item, { signal }),
  create: (input: ${name}Input, signal?: AbortSignal): Promise<ApiResult<${name}Item>> =>
    requestJson(BASE_PATH, ${name}Item, { method: "POST", body: input, signal }),`;
}

function writeClient(entity: Entity): string {
  const name = entity.name;
  return `
  update: (id: string, input: ${name}Update, signal?: AbortSignal): Promise<ApiResult<${name}Item>> =>
    requestJson(\`\${BASE_PATH}/\${encodeURIComponent(id)}\`, ${name}Item, { method: "PATCH", body: input, signal }),
  remove: (id: string, signal?: AbortSignal): Promise<ApiResult<null>> =>
    requestEmpty(\`\${BASE_PATH}/\${encodeURIComponent(id)}\`, { method: "DELETE", signal }),`;
}

export function entityContractSource(entity: Entity, entities: readonly Entity[]): string {
  const name = entity.name;
  const isOwned = isOwnedEntity(entity, entities);
  const updateSchema = isOwned ? `\n\nexport const ${name}Update = ${name}Input.partial();\nexport type ${name}Update = z.infer<typeof ${name}Update>;` : "";
  const imports = isOwned ? "requestEmpty, requestJson, type ApiResult" : "requestJson, type ApiResult";
  return `import { z } from "zod";
import { ${imports} } from "./http";

${schemaLines(entity)}${updateSchema}

const BASE_PATH = "/api/${toSlug(name)}";

export const ${apiName(entity)} = {
${readClient(entity)}${isOwned ? writeClient(entity) : ""}
};
`;
}
