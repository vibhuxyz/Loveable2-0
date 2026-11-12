import { z } from "zod";

export const ACCESS_KEYWORDS = ["owner", "public", "authenticated"] as const;

const ROLE_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;
const ACTION_PATTERN = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;
const MAX_ROLES = 20;
const MAX_ACTIONS = 200;
const MAX_ENTRIES_PER_ACTION = 20;

const RoleSchema = z.string().regex(ROLE_PATTERN);
const AccessEntrySchema = z.string().regex(ROLE_PATTERN);

export const AccessEntriesSchema = z.array(AccessEntrySchema).min(1).max(MAX_ENTRIES_PER_ACTION);

export const RbacConfigSchema = z
  .strictObject({
    roles: z
      .array(RoleSchema)
      .min(1)
      .max(MAX_ROLES)
      .refine((roles) => new Set(roles).size === roles.length, { message: "Roles must be unique" })
      .refine((roles) => roles.every((role) => !(ACCESS_KEYWORDS as readonly string[]).includes(role)), {
        message: `A role cannot be named ${ACCESS_KEYWORDS.join(", ")}`,
      }),
    permissions: z.record(z.string().regex(ACTION_PATTERN), AccessEntriesSchema),
  })
  .refine((config) => Object.keys(config.permissions).length <= MAX_ACTIONS, { message: `At most ${MAX_ACTIONS} actions`, path: ["permissions"] })
  .superRefine((config, context) => {
    const known = new Set<string>([...config.roles, ...ACCESS_KEYWORDS]);
    for (const [action, entries] of Object.entries(config.permissions)) {
      entries.forEach((entry, index) => {
        if (!known.has(entry)) {
          context.addIssue({ code: "custom", message: `"${entry}" is not a role or one of ${ACCESS_KEYWORDS.join(", ")}`, path: ["permissions", action, index] });
        }
      });
    }
  });

export type RbacConfig = z.infer<typeof RbacConfigSchema>;
