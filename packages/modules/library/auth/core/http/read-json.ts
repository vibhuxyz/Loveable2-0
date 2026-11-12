import type { z } from "zod";
import { MAX_BODY_BYTES, MAX_REPORTED_ISSUES } from "../constants";
import { HttpError } from "./errors";

async function readBoundedText(request: Request): Promise<string> {
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
    throw new HttpError(413, "BODY_TOO_LARGE", `The request body is larger than ${MAX_BODY_BYTES} bytes`);
  }
  return text;
}

export async function readJson<Schema extends z.ZodType>(request: Request, schema: Schema): Promise<z.output<Schema>> {
  let body: unknown;
  try {
    body = JSON.parse(await readBoundedText(request));
  } catch (error) {
    if (error instanceof SyntaxError) throw new HttpError(400, "INVALID_JSON", "The request body is not valid JSON");
    throw error;
  }
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.slice(0, MAX_REPORTED_ISSUES).map((issue) => ({ path: issue.path.join("."), message: issue.message }));
  throw new HttpError(400, "INVALID_INPUT", issues[0]?.message ?? "The request is invalid", { issues });
}
