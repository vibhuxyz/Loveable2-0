#!/usr/bin/env bash
set -euo pipefail

SSM_PATH="${SSM_PATH:-/appwright/prod/}"
APP_ENV_FILE=".env"
DEPLOY_ENV_FILE=".deploy.env"

parameters_json="$(aws ssm get-parameters-by-path \
  --path "$SSM_PATH" \
  --with-decryption \
  --recursive \
  --query 'Parameters[].{name: Name, value: Value}' \
  --output json)"

if [ "$(jq 'length' <<<"$parameters_json")" -eq 0 ]; then
  echo "No SSM parameters found under $SSM_PATH" >&2
  exit 1
fi

if jq -e 'any(.[]; .value | test("[\u0027\n\r]"))' <<<"$parameters_json" >/dev/null; then
  echo "An SSM parameter under $SSM_PATH contains a quote or newline, which .env cannot hold" >&2
  exit 1
fi

umask 077

jq -r '.[]
  | (.name | split("/") | last) as $key
  | select($key | startswith("DOCKERHUB_") | not)
  | "\($key)='"'"'\(.value)'"'"'"' <<<"$parameters_json" | sort >"$APP_ENV_FILE"

jq -r '.[]
  | (.name | split("/") | last) as $key
  | select($key | startswith("DOCKERHUB_"))
  | "\($key)='"'"'\(.value)'"'"'"' <<<"$parameters_json" | sort >"$DEPLOY_ENV_FILE"

echo "Rendered $(wc -l <"$APP_ENV_FILE") app variables and $(wc -l <"$DEPLOY_ENV_FILE") deploy variables from $SSM_PATH"
