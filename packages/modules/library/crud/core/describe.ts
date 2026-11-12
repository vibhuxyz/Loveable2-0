import { DEFAULT_SINGULAR_LABEL } from "./constants";
import { resourceOrNotFound } from "./settings";
import type { FieldConfig } from "./schema";

export interface FieldDescriptor extends Omit<FieldConfig, "label"> {
  readonly name: string;
  readonly label: string;
}

export interface ResourceDescriptor {
  readonly key: string;
  readonly label: string;
  readonly singularLabel: string;
  readonly columns: readonly FieldDescriptor[];
  readonly formFields: readonly FieldDescriptor[];
  readonly isSearchable: boolean;
}

function descriptorOf(name: string, field: FieldConfig): FieldDescriptor {
  return { name, ...field };
}

export function describeResource(key: string): ResourceDescriptor {
  const resource = resourceOrNotFound(key);
  const all = Object.entries(resource.fields).map(([name, field]) => descriptorOf(name, field));
  return {
    key,
    label: resource.label,
    singularLabel: resource.singularLabel ?? DEFAULT_SINGULAR_LABEL,
    columns: resource.listFields.flatMap((name) => all.filter((field) => field.name === name)),
    formFields: all,
    isSearchable: resource.searchFields.length > 0,
  };
}
