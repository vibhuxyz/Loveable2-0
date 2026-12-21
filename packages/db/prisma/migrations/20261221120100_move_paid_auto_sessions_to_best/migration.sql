UPDATE "Session" AS s
SET "model" = 'best'
FROM "Project" AS p
JOIN "User" AS u ON u."id" = p."userId"
WHERE s."projectId" = p."id"
  AND s."model" = 'auto'
  AND u."plan" IN ('PRO', 'MAX');
