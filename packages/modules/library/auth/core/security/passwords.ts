import bcrypt from "bcryptjs";
import { BCRYPT_COST } from "../constants";

const TIMING_PLACEHOLDER = "password-for-timing-equalisation";
let placeholderHash: Promise<string> | undefined;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function verifyAgainstPlaceholder(password: string): Promise<false> {
  placeholderHash ??= bcrypt.hash(TIMING_PLACEHOLDER, BCRYPT_COST);
  await bcrypt.compare(password, await placeholderHash);
  return false;
}
