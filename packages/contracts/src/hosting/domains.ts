import { z } from "zod";

export const MAX_HOSTNAME_CHARS = 253;
const MAX_LABEL_CHARS = 63;
const LABEL = /^(?!-)[a-z0-9-]+(?<!-)$/;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const RESERVED_SUFFIXES = [".vercel.app", ".vercel.sh", ".localhost", ".local", ".internal"] as const;

export const DOMAIN_STATUSES = ["PENDING_VERIFICATION", "PENDING_DNS", "ACTIVE"] as const;

export const DnsRecordSchema = z.object({
  type: z.enum(["A", "CNAME", "TXT"]),
  name: z.string(),
  value: z.string(),
  purpose: z.enum(["routing", "verification"]),
});
export type DnsRecord = z.infer<typeof DnsRecordSchema>;

export const ProjectDomainSchema = z.object({
  hostname: z.string(),
  status: z.enum(DOMAIN_STATUSES),
  records: z.array(DnsRecordSchema),
  lastError: z.string().nullable(),
  lastCheckedAt: z.string().nullable(),
});
export type ProjectDomain = z.infer<typeof ProjectDomainSchema>;

export const ProjectDomainListSchema = z.object({ items: z.array(ProjectDomainSchema) });

export const AddDomainRequestSchema = z.object({ hostname: z.string().trim().min(1).max(MAX_HOSTNAME_CHARS) });
export type AddDomainRequest = z.infer<typeof AddDomainRequestSchema>;

export type HostnameResult = { ok: true; hostname: string } | { ok: false; message: string };

function toAsciiHostname(input: string): string | null {
  try {
    return new URL(`http://${input}`).hostname;
  } catch (error) {
    if (error instanceof TypeError) return null;
    throw error;
  }
}

export function normalizeHostname(input: string): HostnameResult {
  const trimmed = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\.$/, "");
  const ascii = trimmed.includes("/") || trimmed.includes(":") ? null : toAsciiHostname(trimmed);
  if (!ascii || ascii.length > MAX_HOSTNAME_CHARS) return { ok: false, message: `"${input.slice(0, MAX_HOSTNAME_CHARS)}" is not a valid domain name.` };
  const labels = ascii.split(".");
  if (labels.length < 2 || IPV4.test(ascii)) return { ok: false, message: "Enter a domain like shop.example.com." };
  if (labels.some((label) => label.length > MAX_LABEL_CHARS || !LABEL.test(label))) {
    return { ok: false, message: `"${ascii}" has an invalid part. Use letters, digits and hyphens.` };
  }
  if (RESERVED_SUFFIXES.some((suffix) => `.${ascii}`.endsWith(suffix))) {
    return { ok: false, message: `"${ascii}" cannot be used as a custom domain.` };
  }
  return { ok: true, hostname: ascii };
}
