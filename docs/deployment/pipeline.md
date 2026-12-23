# CI/CD, secrets, release and rollback

## Workflows

`.github/workflows/ci.yml` runs on pull requests and before every deploy: it installs with the
lockfile and runs `bun run check-types`. It does not run tests or lint.

`.github/workflows/deploy.yml` runs on a push to `main`, or by hand:

1. `ci`: the type check above.
2. `build`: builds the `api` and `agent` images and pushes them to Docker Hub, tagged with the
   commit SHA.
3. `deploy`: assumes the AWS role `appwright-github-deploy` and runs
   `infrastructure/ec2/run-remote-deploy.sh <sha>`.

`run-remote-deploy.sh` sends the files in `infrastructure/ec2/` to the server with SSM. There,
`deploy.sh`:

1. writes `.env` from SSM with `render-env.sh`,
2. pulls the images,
3. runs `prisma migrate deploy` with `DIRECT_URL`,
4. runs `docker compose up -d`,
5. waits up to 180 seconds for `api` and `agent` to be healthy,
6. rolls back to the previous tag if they are not.

The rollback restores images, not the database. Keep migrations backward compatible.

`deploy.sh` also deletes unused Docker images older than 7 days on the whole host, which
includes the other app's images.

![Deploy runs](images/github-deploy-runs.jpg)

## GitHub configuration

| Kind | Names |
| --- | --- |
| Secrets | `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` |
| Variables | `AWS_REGION`, `EC2_INSTANCE_ID` |
| Environment | `production` |

## Server secrets (SSM Parameter Store, `/appwright/prod/`)

Store each as a `SecureString`. `infrastructure/ec2/ssm-parameters.example` is the starting
list; add any model provider keys and `*_MODEL` settings your configuration uses.

- Values cannot contain quotes or newlines.
- Names starting with `DOCKERHUB_` are used only to pull images.
- `PUBLIC_API_URL=https://apiloveable.vibhuxyz.live`
- `WEB_APP_URL` must be the web address people use.

After changing a parameter, run the Deploy workflow again so the containers pick it up.

## Release

```bash
git push origin main
gh run watch
curl -s https://apiloveable.vibhuxyz.live/health
```

## Manual rollback

On the server, with a previous commit SHA that was built:

```bash
cd /home/ubuntu/Loveable2.0
sudo APP_DIR=/home/ubuntu/Loveable2.0 ./deploy.sh <previous-sha>
```
