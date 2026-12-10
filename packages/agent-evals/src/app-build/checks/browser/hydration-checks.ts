import type { Browser } from "playwright-core";
import type { ServerErrorLog } from "../support";
import { failed, passed, type CheckResult } from "../types";
import { gotoSettled } from "./goto-settled";
import { watchPage } from "./watch-page";

export interface HydrationInput {
  readonly baseUrl: string;
  readonly paths: readonly string[];
  readonly serverErrors: ServerErrorLog;
}

async function checkPath(browser: Browser, input: HydrationInput, path: string): Promise<CheckResult> {
  const name = `page ${path} hydrates without errors`;
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const watch = watchPage(page, input.serverErrors);
    const navigation = await gotoSettled(page, `${input.baseUrl}${path}`);
    if (!navigation.ok) return failed(name, navigation.reason);
    const problems = [...watch.hydrationErrors(), ...watch.pageErrors()];
    return problems.length === 0 ? passed(name) : failed(name, problems.join(" | "));
  } finally {
    await context.close();
  }
}

export async function runHydrationChecks(browser: Browser, input: HydrationInput): Promise<CheckResult[]> {
  return Promise.all(input.paths.map((path) => checkPath(browser, input, path)));
}
