import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { GATEWAY_PATHS, type VerificationError } from "@repo/contracts";
import { findUnknownGatewayRoutes } from "./gateway-routes";
import { findHardcodedSecrets } from "./hardcoded-secrets";
import { listSourceFiles } from "./list-source-files";

export async function findSourceViolations(cwd: string): Promise<VerificationError[]> {
  const root = await realpath(cwd).catch(() => cwd);
  const listing = await listSourceFiles(cwd);
  const perFile = await Promise.all(
    listing.files.map(async (file) => {
      const relative = path.relative(root, file);
      const text = await readFile(file, "utf8");
      return [...findHardcodedSecrets(relative, text), ...findUnknownGatewayRoutes(relative, text, GATEWAY_PATHS)];
    }),
  );
  return [...listing.problems, ...perFile.flat()];
}
