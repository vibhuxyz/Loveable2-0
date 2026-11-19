function textOf(stream: unknown): string {
  return stream instanceof Uint8Array ? Buffer.from(stream).toString("utf8") : typeof stream === "string" ? stream : "";
}

export function shellFailureOutput(failure: unknown): string {
  if (typeof failure !== "object" || failure === null || !("stdout" in failure)) return String(failure);
  const stderr = "stderr" in failure ? textOf(failure.stderr) : "";
  return [textOf(failure.stdout), stderr].filter((part) => part.length > 0).join("\n");
}
