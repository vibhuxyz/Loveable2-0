import { CONTRACTS_GLOB } from "./constants";

export function readsContracts(reads: readonly string[]): boolean {
  return reads.includes(CONTRACTS_GLOB);
}
