import { z } from "zod";

const PlatformEnvSchema = z
  .object({
    VERCEL_PLATFORM_TOKEN: z.string().min(1).optional(),
    VERCEL_PLATFORM_TEAM_ID: z.string().min(1).optional(),
  })
  .refine(
    (env) => Boolean(env.VERCEL_PLATFORM_TOKEN) === Boolean(env.VERCEL_PLATFORM_TEAM_ID),
    { message: "Set both VERCEL_PLATFORM_TOKEN and VERCEL_PLATFORM_TEAM_ID, or neither" },
  );

export interface PlatformConfig {
  readonly token: string;
  readonly teamId: string;
}

export function parsePlatformConfig(env: Record<string, string | undefined>): PlatformConfig | null {
  const parsed = PlatformEnvSchema.parse({
    VERCEL_PLATFORM_TOKEN: env.VERCEL_PLATFORM_TOKEN || undefined,
    VERCEL_PLATFORM_TEAM_ID: env.VERCEL_PLATFORM_TEAM_ID || undefined,
  });
  if (!parsed.VERCEL_PLATFORM_TOKEN || !parsed.VERCEL_PLATFORM_TEAM_ID) return null;
  return { token: parsed.VERCEL_PLATFORM_TOKEN, teamId: parsed.VERCEL_PLATFORM_TEAM_ID };
}

export const PLATFORM_CONFIG = parsePlatformConfig(process.env);

export const DRAIN_SECRET = z.string().min(1).nullable().parse(process.env.VERCEL_DRAIN_SECRET || null);
