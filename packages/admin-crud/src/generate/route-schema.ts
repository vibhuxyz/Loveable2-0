export type SchemaSource = "inline" | "contract";

export interface RouteSchemaOptions {
  readonly schemaSource?: SchemaSource;
}

export interface RouteSchemaInput {
  readonly schemaName: string;
  readonly fieldsBody: string;
  readonly slug: string;
  readonly isPartial: boolean;
  readonly schemaSource: SchemaSource;
}

export interface RouteSchemaParts {
  readonly zodImport: readonly string[];
  readonly contractImport: readonly string[];
  readonly definition: string;
}

const ZOD_IMPORT_LINE = 'import { z } from "zod";';

export function routeSchemaParts(input: RouteSchemaInput): RouteSchemaParts {
  if (input.schemaSource === "contract") {
    return {
      zodImport: [],
      contractImport: [`import { ${input.schemaName} } from "@/contracts/${input.slug}";`],
      definition: "",
    };
  }
  const partial = input.isPartial ? ".partial()" : "";
  return {
    zodImport: [ZOD_IMPORT_LINE],
    contractImport: [],
    definition: `const ${input.schemaName} = z.object({\n${input.fieldsBody}\n})${partial};\n\n`,
  };
}
