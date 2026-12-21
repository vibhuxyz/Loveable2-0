#!/usr/bin/env bash
set -euo pipefail

INSTANCE_ID="${EC2_INSTANCE_ID:?EC2_INSTANCE_ID is not set}"
TAG="${1:?usage: run-remote-deploy.sh <image-tag>}"
FILES_DIR="$(cd "$(dirname "$0")" && pwd)"
REMOTE_FILES=(docker-compose.yml Caddyfile deploy.sh render-env.sh)
COMMAND_TIMEOUT_SECONDS=900
POLL_INTERVAL_SECONDS=10
POLL_GRACE_SECONDS=60
REMOTE_APP_DIR="/home/ubuntu/Loveable2.0"

fetch_status() {
  aws ssm get-command-invocation --command-id "$1" --instance-id "$INSTANCE_ID" \
    --query 'Status' --output text 2>&1 || true
}

wait_for_command() {
  local command_id="$1"
  local deadline=$((SECONDS + COMMAND_TIMEOUT_SECONDS + POLL_GRACE_SECONDS))
  local current

  while true; do
    current="$(fetch_status "$command_id")"
    case "$current" in
      Pending | InProgress | Delayed | *InvocationDoesNotExist*) ;;
      *)
        echo "$current"
        return 0
        ;;
    esac
    if [ "$SECONDS" -ge "$deadline" ]; then
      echo "TimedOutWaiting"
      return 0
    fi
    sleep "$POLL_INTERVAL_SECONDS"
  done
}

bundle="$(tar -C "$FILES_DIR" -czf - "${REMOTE_FILES[@]}" | base64 | tr -d '\n')"

remote_script="set -euo pipefail; mkdir -p '$REMOTE_APP_DIR'; cd '$REMOTE_APP_DIR'; echo '$bundle' | base64 -d | tar -xzf -; chmod 700 deploy.sh render-env.sh; APP_DIR='$REMOTE_APP_DIR' ./deploy.sh '$TAG'"

command_id="$(aws ssm send-command \
  --instance-ids "$INSTANCE_ID" \
  --document-name AWS-RunShellScript \
  --timeout-seconds "$COMMAND_TIMEOUT_SECONDS" \
  --parameters "$(jq -cn --arg script "$remote_script" '{commands: [$script], executionTimeout: ["900"]}')" \
  --query 'Command.CommandId' \
  --output text)"

echo "SSM command $command_id sent to $INSTANCE_ID"

status="$(wait_for_command "$command_id")"

aws ssm get-command-invocation --command-id "$command_id" --instance-id "$INSTANCE_ID" \
  --query 'StandardOutputContent' --output text
aws ssm get-command-invocation --command-id "$command_id" --instance-id "$INSTANCE_ID" \
  --query 'StandardErrorContent' --output text >&2

if [ "$status" != "Success" ]; then
  echo "Remote deploy of $TAG ended with status $status" >&2
  exit 1
fi
