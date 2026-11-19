import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const CONFIG_EXPORT = /export default (\{[\s\S]*\}) satisfies \w+;?\s*$/;

export const AuthConfigShape = z.object({ defaultRole: z.string() });
export const ImagesConfigShape = z.object({ slots: z.record(z.string(), z.unknown()) });
export const FieldShape = z.object({
  type: z.enum(["String", "Int", "Boolean", "DateTime"]),
  label: z.string(),
  required: z.boolean(),
  maxLength: z.number().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  options: z.array(z.string()).optional(),
});
export const CrudConfigShape = z.object({
  resources: z.record(
    z.string(),
    z.object({ fields: z.record(z.string(), FieldShape), access: z.object({ create: z.array(z.string()) }) }),
  ),
});

export type Field = z.infer<typeof FieldShape>;

export function parseConfigSource<T>(source: string, schema: z.ZodType<T>): T | undefined {
  const literal = CONFIG_EXPORT.exec(source)?.[1];
  if (!literal) return undefined;
  try {
    const parsed = schema.safeParse(JSON.parse(literal));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export async function readModuleConfig<T>(workspaceDir: string, file: string, schema: z.ZodType<T>): Promise<T | undefined> {
  const source = await readFile(path.join(workspaceDir, file), "utf8").catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  });
  return source === undefined ? undefined : parseConfigSource(source, schema);
}
