#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/appwright}"
HEALTH_TIMEOUT_SECONDS=180
HEALTH_POLL_SECONDS=5
HEALTH_SERVICES=(api agent)

cd "$APP_DIR"

new_tag="${1:?usage: deploy.sh <image-tag>}"
previous_tag="$(cat CURRENT_TAG 2>/dev/null || true)"

./render-env.sh

set -a
source .deploy.env
source .env
set +a

api_domain="${PUBLIC_API_URL#https://}"
api_domain="${api_domain%/}"

compose() {
  TAG="$1" API_DOMAIN="$api_domain" docker compose --env-file .deploy.env "${@:2}"
}

wait_until_healthy() {
  local tag="$1"
  local deadline=$((SECONDS + HEALTH_TIMEOUT_SECONDS))
  local service container status

  for service in "${HEALTH_SERVICES[@]}"; do
    container="$(compose "$tag" ps -q "$service")"
    while true; do
      status="$(docker inspect --format '{{.State.Health.Status}}' "$container" 2>/dev/null || echo missing)"
      [ "$status" = "healthy" ] && break
      if [ "$SECONDS" -ge "$deadline" ]; then
        echo "$service is $status after ${HEALTH_TIMEOUT_SECONDS}s on tag $tag" >&2
        return 1
      fi
      sleep "$HEALTH_POLL_SECONDS"
    done
    echo "$service healthy on tag $tag"
  done
}

echo "$DOCKERHUB_TOKEN" | docker login --username "$DOCKERHUB_USERNAME" --password-stdin

compose "$new_tag" pull --quiet

compose "$new_tag" run --rm --no-deps \
  -e "DATABASE_URL=$DIRECT_URL" \
  --workdir /app/packages/db \
  api bunx --bun prisma migrate deploy

compose "$new_tag" up -d --remove-orphans

if wait_until_healthy "$new_tag"; then
  echo "$new_tag" >CURRENT_TAG
  docker image prune -af --filter "until=168h" >/dev/null
  compose "$new_tag" ps
  exit 0
fi

compose "$new_tag" logs --tail 80 api agent orchestrator >&2

if [ -z "$previous_tag" ]; then
  echo "Deploy of $new_tag failed and there is no previous tag to roll back to" >&2
  exit 1
fi

echo "Rolling back to $previous_tag" >&2
compose "$previous_tag" up -d --remove-orphans
wait_until_healthy "$previous_tag"
echo "Rolled back to $previous_tag; $new_tag failed its health check" >&2
exit 1
