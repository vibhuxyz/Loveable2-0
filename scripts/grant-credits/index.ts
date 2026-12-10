#!/usr/bin/env bun
import { userInfo } from "node:os";
import { grantTopUp, prisma } from "@repo/db";
import { parseGrantArgs, USAGE } from "./parse-args";
import { reportFor } from "./report";

const USAGE_EXIT_CODE = 2;

const parsed = parseGrantArgs(process.argv.slice(2), userInfo().username);
if (parsed.kind === "invalid") {
  console.error(`${parsed.reason}\n${USAGE}`);
  process.exit(USAGE_EXIT_CODE);
}

try {
  const result = await grantTopUp({
    email: parsed.args.email,
    credits: parsed.args.credits,
    reference: parsed.args.reference,
    operator: parsed.args.operator,
  });
  const report = reportFor(result, parsed.args);
  console.log(report.lines.join("\n"));
  process.exitCode = report.exitCode;
} finally {
  await prisma.$disconnect();
}
