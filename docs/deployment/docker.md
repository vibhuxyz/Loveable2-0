# Docker: images and Compose

## Files

| File | Used in production | Purpose |
| --- | --- | --- |
| `infrastructure/docker/api/Dockerfile` | yes | API image |
| `infrastructure/docker/agent/Dockerfile` | yes | agent worker image (includes `git`) |
| `infrastructure/docker/orchestrator/Dockerfile` | no | not built by the pipeline |
| `infrastructure/docker/web/Dockerfile` | no | Vite dev server, local only |
| `infrastructure/docker/workers/Dockerfile` | no | optional Kafka workers |
| `infrastructure/ec2/docker-compose.yml` | yes | what the server runs |
| `docker-compose.yml` (root) | no | local development |

## How the API Dockerfile is written

The build context is always the repository root, because the apps import `packages/*`.

```bash
docker build -f infrastructure/docker/api/Dockerfile -t appwright-api .
docker build -f infrastructure/docker/agent/Dockerfile -t appwright-agent .
```

Step by step:

1. **Pin the base image.** `FROM oven/bun:1.4.2-alpine`, the same Bun version as `package.json`.
2. **Copy every workspace manifest first.** Bun resolves the whole workspace, so one missing
   `package.json` fails the install. When you add a package, add its `COPY` line to each Dockerfile.
3. **Install from the lockfile.** `bun install --frozen-lockfile --ignore-scripts`. This layer is
   cached until a manifest or `bun.lock` changes.
4. **Copy the source.** Only what the service needs: `apps/api`, `apps/orchestrator`,
   `packages`, `templates`.
5. **Generate the Prisma client.** It only needs a syntactically valid `DATABASE_URL`:
   `DATABASE_URL=postgresql://localhost:5432/generate bun run --filter @repo/db db:generate`
6. **Drop root.** Create the `appwright` user and give it `/app/.workspaces`.
7. **Declare a health check.** API: `/health` on 3001. Agent: `/healthz` on 3003.
8. **Start the service.** `CMD ["bun", "--filter", "api", "start"]`

`.dockerignore` keeps `node_modules`, `.env*`, `.git`, `docs` and `ref-ai` out of the image.
Never copy a `.env` file into an image; the server passes it in at run time.

## The production Compose file

`infrastructure/ec2/docker-compose.yml`:

| Service | Image | Notes |
| --- | --- | --- |
| `api` | `${DOCKERHUB_USERNAME}/appwright-api:${TAG}` | published on `127.0.0.1:3001` only, so only nginx reaches it |
| `agent` | `${DOCKERHUB_USERNAME}/appwright-agent:${TAG}` | `EXECUTION_MODE=sandboxed`, `SANDBOX_PROVIDER=e2b` |
| `caddy` | `caddy:2-alpine` | cannot start on this host, see [troubleshooting](troubleshooting.md) |

`api` and `agent` share the `workspaces` volume. `TAG` is the commit SHA.

## Useful commands on the server

```bash
docker ps
docker logs --tail 100 appwright-api-1
docker logs --tail 100 appwright-agent-1
docker restart appwright-api-1
```
