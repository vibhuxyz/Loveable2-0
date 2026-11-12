type LogLevel = "info" | "warn" | "error";

export function log(level: LogLevel, message: string, fields: Record<string, unknown> = {}): void {
  const line = `${JSON.stringify({ level, message, time: new Date().toISOString(), ...fields })}\n`;
  if (level === "error") process.stderr.write(line);
  else process.stdout.write(line);
}
