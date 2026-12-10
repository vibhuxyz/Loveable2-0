CREATE TABLE "tool_mutations" (
    "id" UUID NOT NULL,
    "mutation_key" TEXT NOT NULL,
    "session_id" VARCHAR(30) NOT NULL,
    "path" TEXT NOT NULL,
    "pre_version" TEXT NOT NULL,
    "post_sha256" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "pending_content_encrypted" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tool_mutations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ck_tool_mutations__status" CHECK ("status" IN ('pending', 'applied', 'abandoned', 'conflicted')),
    CONSTRAINT "ck_tool_mutations__pending_content" CHECK ("status" = 'pending' OR "pending_content_encrypted" IS NULL)
);

CREATE UNIQUE INDEX "uq_tool_mutations__mutation_key" ON "tool_mutations"("mutation_key");

CREATE INDEX "idx_tool_mutations__session_id_status" ON "tool_mutations"("session_id", "status");

CREATE INDEX "idx_tool_mutations__created_at" ON "tool_mutations"("created_at");

ALTER TABLE "tool_mutations" ADD CONSTRAINT "tool_mutations_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
