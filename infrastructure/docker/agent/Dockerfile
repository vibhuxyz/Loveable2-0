# Build context is the REPO ROOT, not this directory.
#   docker build -f infrastructure/docker/agent/Dockerfile .
FROM oven/bun:1.4.2-slim

ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/*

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

COPY apps/agent apps/agent
COPY apps/orchestrator apps/orchestrator
COPY packages packages

RUN DATABASE_URL=postgresql://localhost:5432/generate bun run --filter @repo/db db:generate
RUN cd packages/browser && bunx playwright-core install --with-deps chromium \
  && rm -rf /var/lib/apt/lists/*

RUN groupadd --gid 101 appwright && useradd --uid 100 --gid appwright --create-home appwright \
  && mkdir -p /app/.workspaces && chown -R appwright:appwright /app/.workspaces
USER appwright

ENV HEALTH_PORT=3003
EXPOSE 3003
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD bun -e "process.exit((await fetch('http://127.0.0.1:3003/healthz')).ok ? 0 : 1)"

CMD ["bun", "--filter", "agent-worker", "start"]
