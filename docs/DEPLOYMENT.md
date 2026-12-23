# Deploying Appwright

This describes the production setup as it runs today (checked 22 December 2026).
`DEPLOY_AWS.md` is the older plan (ECR, Caddy, RDS) and does not match what is deployed.

## What runs where

| Piece | Where | Address |
| --- | --- | --- |
| Web (`apps/web`) | Vercel project `loveable2-0` | https://lovable2-0.vibhuxyz.live, https://loveable2-0.vercel.app |
| API (`apps/api`) | Docker on EC2, port 3001 on localhost | https://apiloveable.vibhuxyz.live |
| Agent (`apps/agent`) | Docker on the same EC2 | no public port, health on 3003 |
| HTTPS proxy | nginx on the EC2 host, certificates from certbot | ports 80 and 443 |
| Postgres | Neon | `DATABASE_URL`, `DIRECT_URL` |
| Redis | Upstash | `REDIS_URL` |
| Mongo (generated project data) | MongoDB Atlas | `MONGO_DB_PROJECT_DATABASE` |
| Sandboxes | E2B | `E2B_API_KEY` |
| Images | Docker Hub | `appwright-api`, `appwright-agent` |

```
browser ─► Vercel (static web)
   │
   └─► Namecheap DNS ─► EC2 16.4.115.243 ─► nginx :443 ─► api :3001 ─► Neon, Upstash, Atlas
                                                          agent ─────► E2B, model providers
```

The same EC2 host also runs the separate `perp-*` app (`apitradex.vibhuxyz.live`).
Anything you do to nginx, Docker or ports affects both apps.

## Read in this order

1. [Docker: images and Compose](deployment/docker.md)
2. [AWS, DNS and Vercel setup](deployment/infrastructure.md)
3. [nginx and HTTPS](deployment/https.md)
4. [CI/CD, secrets, release and rollback](deployment/pipeline.md)
5. [Troubleshooting](deployment/troubleshooting.md)

## Daily release

Push to `main`. GitHub Actions deploys the API and agent, and Vercel deploys the web app.
Then check:

```bash
curl -s https://apiloveable.vibhuxyz.live/health
```

Expected: `{"ok":true,"service":"api"}`
