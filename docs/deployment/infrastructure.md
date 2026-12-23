# AWS, DNS and Vercel setup

## 1. EC2

| Setting | Value |
| --- | --- |
| Region | `ap-south-1` (Mumbai) |
| Instance | `i-0ec463c592ef50dc5`, `t3.small` |
| Elastic IP | `16.4.115.243` |
| IAM role | `appwright-ec2-instance` |
| Security group | `launch-wizard-1` |
| Software | Docker 29.9.2, Compose v5.6.1, nginx, certbot |
| App folder | `/home/ubuntu/Loveable2.0` |

![EC2 instance summary](images/aws-instance.jpg)

The security group allows 22, 80 and 443 from anywhere.

![Security group inbound rules](images/aws-security-group.jpg)

Port 22 open to everyone is wider than needed. Deploys go through SSM, so you can limit SSH to
your own IP.

The server must be able to read its secrets from SSM Parameter Store (`/appwright/prod/`),
accept SSM commands, and have `aws` and `jq` installed for `render-env.sh`.

## 2. Connecting

Browser: EC2 → instance → Connect → Session Manager.

SSH:

```bash
ssh -i ~/VikramAmazonec2.pem ubuntu@16.4.115.243
```

If you use an SSH alias, set its `HostName` to `16.4.115.243` in `~/.ssh/config`.

## 3. DNS (Namecheap → `vibhuxyz.live` → Advanced DNS)

| Type | Host | Value | For |
| --- | --- | --- | --- |
| A | `apiloveable` | `16.4.115.243` | Appwright API |
| A | `apitradex` | `16.4.115.243` | the other app |

`lovable2-0` points to Vercel. Note the spelling: the web domain is `lovable2-0`, the API
domain is `apiloveable`, and the Vercel address is `loveable2-0`.

![Namecheap host records](images/namecheap-dns.jpg)

## 4. Vercel (web)

| Setting | Value |
| --- | --- |
| Project | `loveable2-0`, connected to `vibhuxyz/Loveable2-0`, branch `main` |
| Root directory | `apps/web`, with files outside it included |
| Framework | Vite |
| Install / build / output | `bun install`, `turbo run build`, `dist` |
| Environment variable | `VITE_API_URL=https://apiloveable.vibhuxyz.live` |

![Vercel production deployment](images/vercel-project.jpg)

![Vercel build settings](images/vercel-build-settings.jpg)

`VITE_API_URL` is baked in at build time. After changing it, redeploy. Anything starting with
`VITE_` is public, so never put a secret there.
