import { Badge } from "@/components/ui/badge";
import type { FieldDescriptor } from "../describe";
import { formatValue } from "./format-value";

export function CellValue({ field, value }: { field: FieldDescriptor; value: unknown }) {
  const text = formatValue(field, value);
  if (field.type === "Boolean") return <Badge variant={value === true ? "default" : "outline"}>{text}</Badge>;
  if (field.options && typeof value === "string") return <Badge variant="secondary">{text}</Badge>;
  return <>{text}</>;
}
