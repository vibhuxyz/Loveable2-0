import { OWNER_FIELD, OWNER_MODULE_FILE, type Entity } from "@repo/contracts";
import { modelImportLine, type GeneratedFile } from "../generate";
import { AUTH_SESSION_IMPORT_LINE, GUEST_COOKIE_MAX_AGE_SECONDS, GUEST_COOKIE_NAME } from "./constants";

export interface OwnerModuleOptions {
  readonly ownedEntities: readonly Entity[];
  readonly hasAuth: boolean;
}

const GUEST_FUNCTIONS = `async function guestOwnerId(): Promise<string> {
  const cookieStore = await cookies();
  const existing = readGuestId(cookieStore.get(GUEST_COOKIE)?.value);
  if (existing) return \`\${GUEST_PREFIX}\${existing}\`;
  const created = randomUUID();
  cookieStore.set(GUEST_COOKIE, created, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_COOKIE_MAX_AGE_SECONDS,
  });
  return \`\${GUEST_PREFIX}\${created}\`;
}

function readGuestId(value: string | undefined): string | undefined {
  return value && GUEST_ID_PATTERN.test(value) ? value : undefined;
}`;

function claimLines(ownedEntities: readonly Entity[]): string {
  return ownedEntities
    .map((entity) => `    ${entity.name}.updateMany({ ${OWNER_FIELD}: fromOwnerId }, { ${OWNER_FIELD}: toOwnerId }),`)
    .join("\n");
}

function signedInFunctions(ownedEntities: readonly Entity[]): string {
  return `async function moveGuestItems(fromOwnerId: string, toOwnerId: string): Promise<void> {
  await Promise.all([
${claimLines(ownedEntities)}
  ]);
}

export async function currentOwnerId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) return guestOwnerId();
  const userOwnerId = \`\${USER_PREFIX}\${userId}\`;
  const cookieStore = await cookies();
  const guestId = readGuestId(cookieStore.get(GUEST_COOKIE)?.value);
  if (guestId) {
    await moveGuestItems(\`\${GUEST_PREFIX}\${guestId}\`, userOwnerId);
    cookieStore.delete(GUEST_COOKIE);
  }
  return userOwnerId;
}`;
}

const GUEST_ONLY_FUNCTION = `export async function currentOwnerId(): Promise<string> {
  return guestOwnerId();
}`;

function importLines({ ownedEntities, hasAuth }: OwnerModuleOptions): string {
  const authLines = hasAuth ? [AUTH_SESSION_IMPORT_LINE, ...ownedEntities.map(modelImportLine)] : [];
  return ['import { randomUUID } from "node:crypto";', 'import { cookies } from "next/headers";', ...authLines].join("\n");
}

export function ownerModuleFile(options: OwnerModuleOptions): GeneratedFile {
  const content = `${importLines(options)}

const GUEST_COOKIE = "${GUEST_COOKIE_NAME}";
const GUEST_COOKIE_MAX_AGE_SECONDS = ${GUEST_COOKIE_MAX_AGE_SECONDS};
const GUEST_PREFIX = "guest:";${options.hasAuth ? '\nconst USER_PREFIX = "user:";' : ""}
const GUEST_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

${GUEST_FUNCTIONS}

${options.hasAuth ? signedInFunctions(options.ownedEntities) : GUEST_ONLY_FUNCTION}
`;
  return { path: OWNER_MODULE_FILE, content };
}
