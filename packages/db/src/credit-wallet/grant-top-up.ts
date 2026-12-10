import { prisma } from "../lib/prisma";
import { grantCredits } from "./grant";

const MAX_REFERENCE_LENGTH = 100;
const MAX_OPERATOR_LENGTH = 50;
const REFERENCE_KEY_PREFIX = "top_up:ref:";

export interface TopUpInput {
  readonly email: string;
  readonly credits: number;
  readonly reference: string;
  readonly operator: string;
}

export type TopUpResult =
  | { readonly kind: "granted"; readonly userId: string; readonly creditsAfter: number }
  | { readonly kind: "already_granted"; readonly userId: string; readonly credits: number }
  | { readonly kind: "user_not_found" }
  | { readonly kind: "rejected"; readonly reason: string };

function flatten(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function topUpKey(reference: string): string {
  return `${REFERENCE_KEY_PREFIX}${flatten(reference).toLowerCase()}`;
}

function inputRejection(input: TopUpInput): string | undefined {
  const reference = flatten(input.reference);
  if (reference.length === 0) return "reference is required";
  if (reference.length > MAX_REFERENCE_LENGTH) return `reference cannot exceed ${MAX_REFERENCE_LENGTH} characters`;
  if (flatten(input.operator).length === 0) return "operator is required";
  return undefined;
}

function noteOf(input: TopUpInput): string {
  return `granted by ${flatten(input.operator).slice(0, MAX_OPERATOR_LENGTH)}: ${flatten(input.reference)}`;
}

async function existingGrant(key: string): Promise<{ userId: string; credits: number } | undefined> {
  const entry = await prisma.billingEntry.findUnique({
    where: { idempotencyKey: key },
    select: { userId: true, credits: true },
  });
  return entry ? { userId: entry.userId, credits: Number(entry.credits) } : undefined;
}

export async function grantTopUp(input: TopUpInput): Promise<TopUpResult> {
  const reason = inputRejection(input);
  if (reason) return { kind: "rejected", reason };
  const user = await prisma.user.findFirst({
    where: { email: { equals: input.email.trim(), mode: "insensitive" } },
    select: { id: true },
  });
  if (!user) return { kind: "user_not_found" };
  const key = topUpKey(input.reference);
  const result = await grantCredits({
    userId: user.id,
    kind: "top_up",
    credits: input.credits,
    idempotencyKey: key,
    note: noteOf(input),
  });
  if (result.kind === "rejected") return result;
  if (result.kind === "granted") return { kind: "granted", userId: user.id, creditsAfter: result.creditsAfter };
  const existing = await existingGrant(key);
  return { kind: "already_granted", userId: existing?.userId ?? user.id, credits: existing?.credits ?? 0 };
}
