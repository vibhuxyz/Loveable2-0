# Deploying Appwright on AWS

GitHub Actions builds Docker images, tags each with the commit SHA, pushes them to ECR, and rolls
them out to one EC2 host running Docker Compose. This is the same pattern as the `perp-*` stack
(SHA-tagged images, one host, shared infra containers), moved from Docker Hub to ECR and from SSH to
SSM.

Path A below is the first deploy. Path B (ECS Fargate) is the upgrade once one host is not enough.

## 1. What runs where

| Piece         | Source                         | AWS target                          | Port | Health         |
| ------------- | ------------------------------ | ----------------------------------- | ---- | -------------- |
| `api`         | `infrastructure/docker/api`    | container on EC2                    | 3001 | `/health`      |
| `orchestrator`| `infrastructure/docker/orchestrator` | container on EC2              | none | none           |
| `agent`       | `infrastructure/docker/agent`  | container on EC2                    | 3003 | `/healthz`     |
| `web`         | `apps/web` (`vite build`)      | S3 + CloudFront (static)            | 443  | n/a            |
| Postgres      | `postgres:17`                  | RDS PostgreSQL 17                   | 5432 |                |
| Redis         | `redis:8`                      | ElastiCache Redis (or container)    | 6379 |                |
| Mongo         | `mongo:7`                      | MongoDB Atlas (or container on EBS) | 27017|                |
| Kafka         | `events` profile               | skip for now                        |      |                |

Notes that change the design:

- **`web/Dockerfile` runs Vite's dev server.** Do not deploy that image. Build static files in CI
  and serve them from S3 + CloudFront.
- **`api` and `agent` share the `workspaces` volume** (`/app/.workspaces`). Docker Compose on one
  host handles this for free. On Fargate it needs EFS (see Path B).
- **Kafka only feeds the optional `workers/*` images** (`--profile events`). Leave it out of the
  first deploy.
- **Mongo:** DocumentDB is not a drop-in for MongoDB. Use Atlas, or a `mongo:7` container with an
  EBS-backed volume.
- **The agent needs outbound internet** to reach E2B and OpenAI. Put the host in a public subnet or
  give private subnets a NAT gateway.

## 2. Gaps in the repo to fix first

These block a production deploy. Each is its own change.

1. `.github/workflows/` does not exist. Add the workflows in section 6.
2. `infrastructure/compose/docker-compose.prod.yml` uses `build:`. The host needs `image:` pointing
   at ECR (section 5).
3. The prod compose has no `mongo`, `AUTH_SECRET`, `SECRETS_ENCRYPTION_KEY`, `PUBLIC_API_URL`,
   `WEB_APP_URL`. `api` throws at boot in production if the last two point at localhost.
4. `api`, `web` and `orchestrator` have no healthcheck in their Dockerfiles, and `api` and `web`
   run as root (`agent` and `orchestrator` already drop to a non-root user).
5. `bun install --frozen-lockfile || bun install` silently falls back when the lockfile drifts.
   Use `--frozen-lockfile` only in CI-built images.
6. No migration step is wired for production. `@repo/db` only has `db:migrate` (`prisma migrate
   dev`). Production needs `prisma migrate deploy` (section 7).

## 3. One-time AWS setup (Path A)

Pick one region, for example `ap-south-1`, and use it everywhere.

**Network.** One VPC, two public subnets, two private subnets. EC2 in a public subnet. RDS and
ElastiCache in private subnets.

**Security groups.**

| Group   | Inbound                                  |
| ------- | ---------------------------------------- |
| `app`   | 80, 443 from `0.0.0.0/0`. No port 22.    |
| `db`    | 5432 from `app` only                     |
| `cache` | 6379 from `app` only                     |

**ECR.** One repository per image: `appwright-api`, `appwright-orchestrator`, `appwright-agent`.
Add a lifecycle rule that keeps the last 20 images so rollbacks stay possible.

**RDS.** PostgreSQL 17, Multi-AZ off for the first deploy, automated backups on. Put the connection
string in SSM Parameter Store (section 4).

**ElastiCache.** Redis, single node, same VPC. `REDIS_URL=redis://<endpoint>:6379`.

**EC2.** Ubuntu 24.04, `t3.large` as a starting point, 40 GB gp3. Attach an instance profile with:

- `AmazonSSMManagedInstanceCore` (lets GitHub run deploys over SSM, so SSH stays closed)
- ECR pull: `ecr:GetAuthorizationToken`, `ecr:BatchGetImage`, `ecr:GetDownloadUrlForLayer`
- read on `/appwright/prod/*` in SSM Parameter Store

Install Docker and the AWS CLI:

```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 awscli
sudo systemctl enable --now docker
sudo mkdir -p /opt/appwright && sudo chown ubuntu: /opt/appwright
```

**TLS and routing.** Run Caddy on the host for automatic HTTPS. Point `api.example.com` at the
Elastic IP of the instance.

**Web.** S3 bucket (private) + CloudFront with Origin Access Control + ACM certificate in
`us-east-1`. Point `app.example.com` at CloudFront. Add a custom error response that returns
`/index.html` for 403 and 404 so client-side routes work.

## 4. Secrets and config

Store each value as an SSM `SecureString` under `/appwright/prod/`:

```
DATABASE_URL  REDIS_URL  MONGO_DB_PROJECT_DATABASE
AUTH_SECRET  SECRETS_ENCRYPTION_KEY
GEMINI_API_KEY  OPENAI_API_KEY  E2B_API_KEY
VERCEL_CLIENT_ID  VERCEL_CLIENT_SECRET  VERCEL_INTEGRATION_SLUG
```

Plain config (not secret): `PUBLIC_API_URL=https://api.example.com`,
`WEB_APP_URL=https://app.example.com`, `DEFAULT_MODEL`, `NODE_ENV=production`.

`/opt/appwright/render-env.sh` writes `/opt/appwright/.env` from SSM before every deploy:

```bash
#!/usr/bin/env bash
set -euo pipefail
aws ssm get-parameters-by-path --path /appwright/prod/ --with-decryption \
  --query 'Parameters[].[Name,Value]' --output text \
  | awk -F'\t' '{n=$1; sub(".*/","",n); print n "=" $2}' > /opt/appwright/.env
chmod 600 /opt/appwright/.env
```

Never put secrets in `VITE_*`. `VITE_API_URL` is public by design.

## 5. Compose file on the host

Save as `/opt/appwright/docker-compose.yml` (a copy lives in the repo as
`infrastructure/compose/docker-compose.aws.yml` once you add it):

```yaml
services:
  api:
    image: ${ECR_REGISTRY}/appwright-api:${TAG}
    env_file: .env
    environment:
      PORT: 3001
      NODE_ENV: production
    ports:
      - "127.0.0.1:3001:3001"
    volumes:
      - workspaces:/app/.workspaces
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3001/health"]
      interval: 10s
      retries: 5

  orchestrator:
    image: ${ECR_REGISTRY}/appwright-orchestrator:${TAG}
    env_file: .env
    restart: unless-stopped

  agent:
    image: ${ECR_REGISTRY}/appwright-agent:${TAG}
    env_file: .env
    environment:
      EXECUTION_MODE: sandboxed
      SANDBOX_PROVIDER: e2b
      HEALTH_PORT: 3003
    volumes:
      - workspaces:/app/.workspaces
    restart: unless-stopped

  caddy:
    image: caddy:2-alpine
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
    network_mode: host
    restart: unless-stopped

volumes:
  workspaces:
  caddy_data:
```

`Caddyfile`:

```
api.example.com {
  reverse_proxy 127.0.0.1:3001
}
```

`/opt/appwright/deploy.sh <sha>`:

```bash
#!/usr/bin/env bash
set -euo pipefail
cd /opt/appwright
export TAG="$1"
export ECR_REGISTRY="$(aws sts get-caller-identity --query Account --output text).dkr.ecr.${AWS_REGION}.amazonaws.com"
./render-env.sh
aws ecr get-login-password | docker login --username AWS --password-stdin "$ECR_REGISTRY"
docker compose pull
docker compose run --rm api bunx --bun prisma migrate deploy --schema packages/db/prisma/schema.prisma
docker compose up -d --remove-orphans
echo "$TAG" > /opt/appwright/CURRENT_TAG
```

Check the `--schema` path against `packages/db` before first use. `prisma migrate deploy` is the
production command. Never run `migrate dev` against RDS.

## 6. GitHub Actions

### 6.1 AWS trust (OIDC, no stored keys)

1. IAM, Identity providers, add `token.actions.githubusercontent.com` with audience
   `sts.amazonaws.com`.
2. Create role `appwright-deploy` (do not name it `GitHubActions`, which is a known problem for the
   credentials action) with this trust policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:<OWNER>/<REPO>:environment:production"
        }
      }
    }
  ]
}
```

GitHub changed the `sub` claim format for repositories created after 15 July 2026 (it can include
`@<ORG_ID>` and `@<REPO_ID>`). Print the real claim from a test run and match it exactly.

3. Permissions for the role: ECR push to the three repositories, `ssm:SendCommand` on the instance
   and `AWS-RunShellScript`, `ssm:GetCommandInvocation`, and `s3:PutObject`, `s3:DeleteObject`,
   `s3:ListBucket` on the web bucket, `cloudfront:CreateInvalidation`.

In GitHub, create an environment named `production` (add required reviewers if you want approval
before deploys). Add variables: `AWS_REGION`, `AWS_ROLE_ARN`, `INSTANCE_ID`, `WEB_BUCKET`,
`CLOUDFRONT_ID`, `VITE_API_URL`.

### 6.2 `.github/workflows/ci.yml`

```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.13
      - run: bun install --frozen-lockfile
      - run: bun run check-types
      - run: bun run lint
      - run: bun run test
```

### 6.3 `.github/workflows/deploy.yml`

```yaml
name: deploy
on:
  workflow_run:
    workflows: [ci]
    branches: [main]
    types: [completed]
permissions:
  id-token: write
  contents: read
concurrency:
  group: deploy-production
  cancel-in-progress: false
jobs:
  images:
    if: ${{ github.event.workflow_run.conclusion == 'success' }}
    runs-on: ubuntu-latest
    environment: production
    strategy:
      matrix:
        service: [api, orchestrator, agent]
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.workflow_run.head_sha }}
      - uses: aws-actions/configure-aws-credentials@v6.3.1
        with:
          role-to-assume: ${{ vars.AWS_ROLE_ARN }}
          aws-region: ${{ vars.AWS_REGION }}
      - id: ecr
        uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/setup-buildx-action@v3
      - uses: docker/build-push-action@v6
        with:
          context: .
          file: infrastructure/docker/${{ matrix.service }}/Dockerfile
          push: true
          tags: ${{ steps.ecr.outputs.registry }}/appwright-${{ matrix.service }}:${{ github.event.workflow_run.head_sha }}
          cache-from: type=gha,scope=${{ matrix.service }}
          cache-to: type=gha,mode=max,scope=${{ matrix.service }}

  web:
    if: ${{ github.event.workflow_run.conclusion == 'success' }}
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.workflow_run.head_sha }}
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.13
      - run: bun install --frozen-lockfile
      - run: bun --filter web build
        env:
          VITE_API_URL: ${{ vars.VITE_API_URL }}
      - uses: aws-actions/configure-aws-credentials@v6.3.1
        with:
          role-to-assume: ${{ vars.AWS_ROLE_ARN }}
          aws-region: ${{ vars.AWS_REGION }}
      - run: aws s3 sync apps/web/dist s3://${{ vars.WEB_BUCKET }} --delete
      - run: aws cloudfront create-invalidation --distribution-id ${{ vars.CLOUDFRONT_ID }} --paths "/*"

  deploy:
    needs: [images, web]
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: aws-actions/configure-aws-credentials@v6.3.1
        with:
          role-to-assume: ${{ vars.AWS_ROLE_ARN }}
          aws-region: ${{ vars.AWS_REGION }}
      - id: send
        run: |
          id=$(aws ssm send-command \
            --instance-ids "${{ vars.INSTANCE_ID }}" \
            --document-name AWS-RunShellScript \
            --parameters 'commands=["AWS_REGION=${{ vars.AWS_REGION }} /opt/appwright/deploy.sh ${{ github.event.workflow_run.head_sha }}"]' \
            --query Command.CommandId --output text)
          echo "id=$id" >> "$GITHUB_OUTPUT"
      - run: |
          aws ssm wait command-executed \
            --command-id "${{ steps.send.outputs.id }}" \
            --instance-id "${{ vars.INSTANCE_ID }}"
```

Build the images in a repo-root context (the Dockerfiles require it, see
`infrastructure/docker/README.md`). Pin the action versions you actually use; the ones above
are the current majors from their READMEs at the time of writing, so check each release page
before merging.

## 7. First deploy checklist

1. Create AWS resources (section 3) and SSM parameters (section 4).
2. Copy `docker-compose.yml`, `Caddyfile`, `render-env.sh`, `deploy.sh` to `/opt/appwright`, and
   `chmod +x` the scripts.
3. Set the GitHub `production` environment variables and push to `main`.
4. Confirm: `curl https://api.example.com/health` returns `{"ok":true,"service":"api"}`, and the
   agent container reports healthy in `docker ps` (it exposes `/healthz` on 3003 internally).
5. Set the Vercel OAuth redirect to `https://api.example.com/vercel/callback`.
6. Open `https://app.example.com`, register, and run one generation end to end.

## 8. Rollback

Every image is tagged with a commit SHA, so rollback is a redeploy of the previous SHA:

```bash
aws ssm send-command --instance-ids <id> --document-name AWS-RunShellScript \
  --parameters 'commands=["AWS_REGION=<region> /opt/appwright/deploy.sh <previous-sha>"]'
```

`/opt/appwright/CURRENT_TAG` records what is live. Prisma migrations do not roll back. Ship schema
changes as expand, then switch, then contract across separate deploys, so the previous image still
works against the new schema.

## 9. Path B: ECS Fargate (later)

Move to this when you need more than one host or zero-downtime rolling deploys.

- One ECS service per image behind an ALB (api only). Orchestrator and agent have no inbound
  traffic.
- Replace `deploy.sh` with `amazon-ecs-render-task-definition` + `amazon-ecs-deploy-task-definition`
  and `wait-for-service-stability: true`. Keep SHA tags so rollback stays a redeploy.
- Secrets move from SSM-to-`.env` to task-definition `secrets` pointing at Secrets Manager or SSM.
- **Blocker to resolve first:** `api` and `agent` share `/app/.workspaces`. Fargate tasks cannot
  share a local volume, so mount one EFS access point into both services, or change the
  workspace handoff so it does not rely on a shared disk.
- Run migrations as a one-off ECS task (`run-task: true`, `wait-for-task-stopped: true`) before the
  service update.

## 10. Cost and safety notes

- RDS, ElastiCache, the instance, the Elastic IP and CloudFront are the recurring costs. Check the
  AWS pricing calculator for your region before creating them.
- Set an AWS Budget alert on day one.
- The agent spends money on every generation (OpenAI, Gemini, E2B). Keep the credit limits in
  `apps/api/src/billing` enforced before opening signups.
- Turn on RDS automated backups and test one restore before launch.
