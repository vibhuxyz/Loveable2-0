# Troubleshooting

## Sign-in fails and `/health` does not answer (22 December 2026)

**Symptom:** the web app loaded, but no request reached the API. Port 443 was closed.

**Cause:** the Compose file starts Caddy on the host network. nginx already held port 80 for
the other app, so Caddy restarted forever:

```
listening on :80: listen tcp :80: bind: address already in use
```

The deploy still passed, because it only health-checks `api` and `agent`.

**Fix:** serve the API through nginx ([HTTPS guide](https.md)) and stop Caddy:

```bash
sudo docker stop appwright-caddy-1
```

**Still open:** the next deploy starts Caddy again. It fails without affecting nginx, but the
`caddy` service should be removed from `infrastructure/ec2/docker-compose.yml`.

## Checks, from the outside in

| Check | Command | If it fails |
| --- | --- | --- |
| DNS | `dig +short apiloveable.vibhuxyz.live @1.1.1.1` | fix the Namecheap record |
| Your resolver | `dig +short apiloveable.vibhuxyz.live` | cached "not found"; wait or use `1.1.1.1` |
| HTTPS | `curl -i https://apiloveable.vibhuxyz.live/health` | check nginx and the certificate |
| nginx | `sudo nginx -t` and `sudo systemctl status nginx` | read `/var/log/nginx/error.log` |
| API | `curl http://127.0.0.1:3001/health` on the server | `docker logs appwright-api-1` |
| Deploy | `gh run list --workflow=deploy.yml` | `gh run view <id> --log-failed` |

## Sign-in messages

- "Invalid email or password": the API is reachable. The account or password is wrong in the
  production database, which is separate from your local one.
- "Too many login attempts": wait and try again.

## SSH hangs

The alias probably points to an old IP. Use `16.4.115.243`.
