import { prisma } from "@repo/db";
import type { NextFunction, Request, Response } from "express";

export function parseAdminEmails(raw: string | undefined): ReadonlySet<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0),
  );
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const admins = parseAdminEmails(process.env.ADMIN_EMAILS);
  const user = req.userId
    ? await prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } })
    : null;
  if (!user || !admins.has(user.email.toLowerCase())) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Admin access required", details: {}, requestId: "" },
    });
  }
  next();
}
