import { MAX_CONFIG_FILE_BYTES } from "./constants";
import type { JsonValue } from "./types";

const CONFIG_FILE_PATTERN =
  /^import type \{ (\w+) \} from "([^"\r\n]+)";\r?\n\r?\nexport default (\{[\s\S]*\}) satisfies \1;\r?\n?$/;

export interface ConfigFileParts {
  readonly typeName: string;
  readonly importPath: string;
  readonly value: JsonValue;
}

export type ParsedConfigFile =
  | { ok: true; parts: ConfigFileParts }
  | { ok: false; reason: string };

export function parseConfigFile(source: string): ParsedConfigFile {
  if (Buffer.byteLength(source, "utf8") > MAX_CONFIG_FILE_BYTES) {
    return { ok: false, reason: `is larger than ${MAX_CONFIG_FILE_BYTES} bytes` };
  }
  const match = CONFIG_FILE_PATTERN.exec(source);
  const typeName = match?.[1];
  const importPath = match?.[2];
  const literal = match?.[3];
  if (!typeName || !importPath || !literal) {
    return { ok: false, reason: "is not in the canonical settings format" };
  }
  try {
    return { ok: true, parts: { typeName, importPath, value: JSON.parse(literal) as JsonValue } };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { ok: false, reason: `has a settings object that is not valid JSON: ${error.message}` };
    }
    throw error;
  }
}

export function formatConfigFile({ typeName, importPath, value }: ConfigFileParts): string {
  const literal = JSON.stringify(value, null, 2);
  return `import type { ${typeName} } from "${importPath}";\n\nexport default ${literal} satisfies ${typeName};\n`;
}
