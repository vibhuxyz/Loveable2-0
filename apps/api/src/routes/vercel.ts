import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { encryptSecret, prisma } from "@repo/db";
import { Router } from "express";
import { PUBLIC_API_URL, WEB_APP_URL, requireEnv } from "../env";
import { log } from "../log";
import { ownedProjectId } from "../ownership";

// Two routers, because they have different trust levels. The callback is
// called by Vercel with no session at all, so it is mounted *before* the
// app-wide auth wall and trusts only the signed state. Everything else sits
// behind the wall like every other route.
export const vercelRouter = Router();
export const vercelCallbackRouter = Router();

// D41: Appwright holds a revocable OAuth token, never a raw provider
// credential, and the connect moment is at Deploy — nothing during
// generation. This is the "external installation flow"
// (vercel.com/docs/integrations/create-integration/submit-integration
// #external-installation-flow): we send the user to Vercel's own consent
// screen, Vercel redirects back to VERCEL_REDIRECT_URI with a short-lived
// `code`, we exchange it server-side for a long-lived access token.
//
// The redirect URI is derived from PUBLIC_API_URL, not configured on its
// own. Vercel sends the *user's browser* there, so a localhost value lands
// on the user's own laptop and the flow dies silently. One public origin,
// one place to get it wrong.
const VERCEL_REDIRECT_URI =
  process.env.VERCEL_REDIRECT_URI ?? `${PUBLIC_API_URL}/vercel/callback`;

const STATE_TTL_MS = 10 * 60 * 1000;

// The state carries the *userId*, because the connection belongs to the
// person, not the app. It is HMAC-signed: Vercel hands it back to an
// unauthenticated callback, so the signature is the only thing standing
// between a stranger and "write my token into that user's account".
//
// The signed state is also why /vercel/connect is an authed POST returning a
// URL rather than a redirect the browser follows from an <a href> — a
// top-level navigation carries no Authorization header, so the userId has to
// be sealed into the state at the moment we still know who is asking.
function sign(payload: string): string {
  return createHmac("sha256", requireEnv("SECRETS_ENCRYPTION_KEY"))
    .update(`vercel-oauth-state:${payload}`)
    .digest("hex");
}

function makeState(userId: string, projectId: string): string {
  const payload = `${userId}.${projectId}.${Date.now()}.${randomBytes(8).toString("hex")}`;
  return `${payload}.${sign(payload)}`;
}

function verifyState(
  state: string,
): { userId: string; projectId: string } | null {
  const parts = state.split(".");
  if (parts.length !== 5) return null;

  const [userId, projectId, issuedAt, nonce, signature] = parts as [
    string,
    string,
    string,
    string,
    string,
  ];
  const expected = sign(`${userId}.${projectId}.${issuedAt}.${nonce}`);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const age = Date.now() - Number(issuedAt);
  if (!Number.isFinite(age) || age < 0 || age > STATE_TTL_MS) return null;

  return { userId, projectId };
}

vercelRouter.post("/project/:id/vercel/connect", async (req, res) => {
  const projectId = await ownedProjectId(req.params.id, req.userId!);
  if (!projectId) return res.status(404).json({ error: "not found" });

  const slug = requireEnv("VERCEL_INTEGRATION_SLUG");
  const authorizeUrl = new URL(`https://vercel.com/integrations/${slug}/new`);
  authorizeUrl.searchParams.set("state", makeState(req.userId!, projectId));
  authorizeUrl.searchParams.set(
    "next",
    `${WEB_APP_URL}/#/project/${projectId}`,
  );

  res.json({ url: authorizeUrl.toString() });
});

vercelCallbackRouter.get("/vercel/callback", async (req, res) => {
  const code = String(req.query.code ?? "");
  const state = String(req.query.state ?? "");
  const teamId = req.query.teamId ? String(req.query.teamId) : null;

  if (!code) return res.status(400).send("Missing code from Vercel callback.");

  const verified = verifyState(state);
  if (!verified) {
    return res
      .status(400)
      .send("Invalid or expired state. Start the connect flow again.");
  }
  const { userId, projectId } = verified;

  const VERCEL_CLIENT_ID = requireEnv("VERCEL_CLIENT_ID");
  const VERCEL_CLIENT_SECRET = requireEnv("VERCEL_CLIENT_SECRET");

  const tokenRes = await fetch("https://api.vercel.com/v2/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: VERCEL_CLIENT_ID,
      client_secret: VERCEL_CLIENT_SECRET,
      code,
      redirect_uri: VERCEL_REDIRECT_URI,
    }),
  });

  if (!tokenRes.ok) {
    log.error("Vercel token exchange failed", { body: await tokenRes.text() });
    return res.status(502).send("Could not connect to Vercel. Try again.");
  }

  const token = (await tokenRes.json()) as {
    access_token: string;
    team_id: string | null;
    installation_id?: string;
  };

  const configurationId = req.query.configurationId
    ? String(req.query.configurationId)
    : (token.installation_id ?? null);
  const effectiveTeamId = teamId ?? token.team_id;
  const encryptedToken = encryptSecret(token.access_token);

  // Upsert on userId: reconnecting replaces the token in place instead of
  // stacking a second row, and it is why the user is asked exactly once no
  // matter how many projects they later create.
  await prisma.vercelConnection.upsert({
    where: { userId },
    create: {
      userId,
      encryptedToken,
      teamId: effectiveTeamId,
      configurationId,
    },
    update: { encryptedToken, teamId: effectiveTeamId, configurationId },
  });

  res.redirect(`${WEB_APP_URL}/#/project/${projectId}?vercel=connected`);
});

vercelRouter.get("/vercel/status", async (req, res) => {
  const connection = await prisma.vercelConnection.findUnique({
    where: { userId: req.userId! },
    select: { teamId: true, createdAt: true },
  });
  res.json({
    connected: !!connection,
    teamId: connection?.teamId ?? null,
    connectedAt: connection?.createdAt.toISOString() ?? null,
  });
});

vercelRouter.delete("/vercel/connection", async (req, res) => {
  await prisma.vercelConnection.deleteMany({ where: { userId: req.userId! } });
  res.status(204).end();
});
