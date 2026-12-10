import { ME_PATH } from "../constants";
import { expectStatus, failed, passed, skipped, type CheckResult } from "../types";
import { DELETED_STATUSES, REDIRECT_STATUSES, SETTINGS_API_PATH, SETTINGS_PAGE_PATH, SIGN_OUT_PATH, UNAUTHORIZED_STATUSES } from "./constants";
import { signedInEmail } from "./account-checks";
import { SettingsEnvelope } from "./schemas";
import type { SignedInAccount, TodoCheckContext } from "./types";

const SETTINGS_CHECKS = ["signed-in user can read settings", "settings changes persist", "signed-in user can open /settings"] as const;
const SIGN_OUT_CHECKS = ["sign out", "sign out ends the session on the server"] as const;
const SIGN_IN_PAGE = /sign-?in|log-?in/i;

async function anonymousChecks(context: TodoCheckContext): Promise<CheckResult[]> {
  const anonymous = context.newSession();
  const api = await anonymous.request({ method: "GET", path: SETTINGS_API_PATH });
  const page = await anonymous.request({ method: "GET", path: SETTINGS_PAGE_PATH });
  const isRedirected = (REDIRECT_STATUSES as readonly number[]).includes(page.status) && SIGN_IN_PAGE.test(page.location ?? "");
  const isRefused = (UNAUTHORIZED_STATUSES as readonly number[]).includes(page.status) || page.status === 403;
  return [
    expectStatus("signed-out visitors cannot read settings", api.status, UNAUTHORIZED_STATUSES, api.text),
    isRedirected || isRefused ? passed("signed-out visitors cannot open /settings", `status ${page.status}`) : failed("signed-out visitors cannot open /settings", `status ${page.status}, location ${page.location ?? "none"}`),
  ];
}

async function signedInChecks(account: SignedInAccount, displayName: string): Promise<CheckResult[]> {
  const { session } = account;
  const read = await session.request({ method: "GET", path: SETTINGS_API_PATH });
  const saved = await session.request({ method: "PUT", path: SETTINGS_API_PATH, json: { displayName } });
  const reread = SettingsEnvelope.safeParse((await session.request({ method: "GET", path: SETTINGS_API_PATH })).json);
  const page = await session.request({ method: "GET", path: SETTINGS_PAGE_PATH });
  const isPersisted = saved.status === 200 && reread.success && reread.data.settings.displayName === displayName;
  return [
    read.status === 200 && SettingsEnvelope.safeParse(read.json).success ? passed(SETTINGS_CHECKS[0]) : failed(SETTINGS_CHECKS[0], `status ${read.status}: ${read.text.slice(0, 160)}`),
    isPersisted ? passed(SETTINGS_CHECKS[1]) : failed(SETTINGS_CHECKS[1], `PUT answered ${saved.status}; the saved name was not read back`),
    expectStatus(SETTINGS_CHECKS[2], page.status, [200], page.text),
  ];
}

async function signOutChecks(context: TodoCheckContext, account: SignedInAccount): Promise<CheckResult[]> {
  const before = account.session.cookies();
  const response = await account.session.request({ method: "POST", path: SIGN_OUT_PATH });
  const replayed = context.newSession(before);
  const [email, settings] = await Promise.all([signedInEmail(replayed), replayed.request({ method: "GET", path: SETTINGS_API_PATH })]);
  const isEnded = email === null && settings.status === 401;
  return [
    expectStatus(SIGN_OUT_CHECKS[0], response.status, DELETED_STATUSES, response.text),
    isEnded ? passed(SIGN_OUT_CHECKS[1]) : failed(SIGN_OUT_CHECKS[1], `the old session cookie still works: ${ME_PATH} user ${email ?? "none"}, settings status ${settings.status}`),
  ];
}

export async function runSessionChecks(context: TodoCheckContext, account: SignedInAccount | undefined): Promise<CheckResult[]> {
  const anonymous = await anonymousChecks(context);
  if (!account) return [...anonymous, ...[...SETTINGS_CHECKS, ...SIGN_OUT_CHECKS].map((name) => skipped(name, "no signed-in account"))];
  return [...anonymous, ...(await signedInChecks(account, `Tester ${context.runLabel}`)), ...(await signOutChecks(context, account))];
}
