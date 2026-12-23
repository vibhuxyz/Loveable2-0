# Build context is the REPO ROOT, not this directory.
#   docker build -f infrastructure/docker/api/Dockerfile .
FROM oven/bun:1.4.2-alpine

RUN apk add --no-cache git rsync

WORKDIR /app

# Every workspace manifest is copied before installing: Bun resolves the whole
# workspace graph, so one missing member fails the install.
COPY package.json bun.lock* ./
COPY apps/agent/package.json                       apps/agent/
COPY apps/api/package.json                         apps/api/
COPY apps/orchestrator/package.json                apps/orchestrator/
COPY apps/web/package.json                         apps/web/
COPY packages/admin-crud/package.json              packages/admin-crud/
COPY packages/agent-core/package.json              packages/agent-core/
COPY packages/agent-evals/package.json             packages/agent-evals/
COPY packages/assets/package.json                  packages/assets/
COPY packages/auth/package.json                    packages/auth/
COPY packages/blueprint/package.json               packages/blueprint/
COPY packages/browser/package.json                 packages/browser/
COPY packages/cache/package.json                   packages/cache/
COPY packages/config/package.json                  packages/config/
COPY packages/contracts/package.json               packages/contracts/
COPY packages/db/package.json                      packages/db/
COPY packages/decision-engine/package.json         packages/decision-engine/
COPY packages/eslint-config/package.json           packages/eslint-config/
COPY packages/events/package.json                  packages/events/
COPY packages/logger/package.json                  packages/logger/
COPY packages/media/package.json                   packages/media/
COPY packages/modules/package.json                 packages/modules/
COPY packages/planner/package.json                 packages/planner/
COPY packages/sandbox/package.json                 packages/sandbox/
COPY packages/selection/package.json               packages/selection/
COPY packages/tools/package.json                   packages/tools/
COPY packages/typescript-config/package.json       packages/typescript-config/
COPY packages/ui-system/package.json               packages/ui-system/
COPY packages/verify/package.json                  packages/verify/
COPY packages/workspace/package.json               packages/workspace/
COPY workers/evaluation/package.json               workers/evaluation/
COPY workers/indexing/package.json                 workers/indexing/
COPY workers/ingestion/package.json                workers/ingestion/
COPY workers/maintenance/package.json              workers/maintenance/
COPY scripts/package.json                            scripts/

RUN bun install --frozen-lockfile --ignore-scripts

COPY apps/api apps/api
COPY apps/orchestrator apps/orchestrator
COPY packages packages
COPY templates templates
RUN DATABASE_URL=postgresql://localhost:5432/generate bun run --filter @repo/db db:generate

RUN addgroup -S -g 101 appwright && adduser -S -u 100 appwright -G appwright \
  && mkdir -p /app/.workspaces && chown -R appwright:appwright /app/.workspaces
USER appwright

ENV PORT=3001
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3001/health || exit 1

CMD ["bun", "--filter", "api", "start"]
