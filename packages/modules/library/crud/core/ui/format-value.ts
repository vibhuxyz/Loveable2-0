import type { FieldDescriptor } from "../describe";

const DATE_FORMAT = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const NUMBER_FORMAT = new Intl.NumberFormat("en");
const EMPTY_VALUE = "—";

export function formatValue(field: FieldDescriptor, value: unknown): string {
  if (value === null || value === undefined || value === "") return EMPTY_VALUE;
  switch (field.type) {
    case "DateTime":
      return typeof value === "string" ? DATE_FORMAT.format(new Date(value)) : EMPTY_VALUE;
    case "Boolean":
      return value === true ? "Yes" : "No";
    case "Int":
      return typeof value === "number" ? NUMBER_FORMAT.format(value) : EMPTY_VALUE;
    case "String":
      return String(value);
    default: {
      const unhandled: never = field.type;
      return String(unhandled);
    }
  }
}
