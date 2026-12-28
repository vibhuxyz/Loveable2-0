#!/usr/bin/env bash
set -euo pipefail

ROOT=/opt/appwright-mongo
NAME=appwright-mongo
NETWORK=appwright-data
IMAGE=mongo:7
MONGO_UID=999
CERT_DAYS=825
READY_ATTEMPTS=30

if docker ps -a --format '{{.Names}}' | grep -qx "$NAME"; then
  echo "container $NAME already exists, nothing changed"
  exit 1
fi

install -d -m 700 "$ROOT" "$ROOT/ca"
install -d -m 755 "$ROOT/tls"
cd "$ROOT"

openssl req -x509 -newkey rsa:4096 -nodes -days 3650 -subj "/CN=appwright-mongo-ca" \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,keyCertSign,cRLSign" \
  -keyout ca/ca.key -out tls/ca.pem 2>/dev/null
openssl req -newkey rsa:2048 -nodes -subj "/CN=$NAME" -keyout ca/server.key -out ca/server.csr 2>/dev/null
printf '%s\n' \
  "subjectAltName=DNS:$NAME,DNS:localhost,IP:127.0.0.1" \
  "extendedKeyUsage=serverAuth,clientAuth" > ca/server.ext
openssl x509 -req -in ca/server.csr -CA tls/ca.pem -CAkey ca/ca.key -CAcreateserial \
  -days "$CERT_DAYS" -extfile ca/server.ext -out ca/server.crt 2>/dev/null
cat ca/server.crt ca/server.key > tls/server.pem
openssl rand -base64 756 > tls/keyfile
chmod 444 tls/ca.pem
chmod 400 tls/server.pem tls/keyfile ca/ca.key ca/server.key
chown "$MONGO_UID:$MONGO_UID" tls/server.pem tls/keyfile

umask 077
printf 'MONGO_ADMIN_USER=appwright-admin\nMONGO_ADMIN_PASSWORD=%s\n' "$(openssl rand -hex 32)" > admin.env

docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK" >/dev/null
docker run -d --name "$NAME" --restart unless-stopped \
  --network "$NETWORK" -p 127.0.0.1:27017:27017 \
  --memory 400m --memory-swap 800m \
  --log-opt max-size=10m --log-opt max-file=3 \
  -v appwright-mongo-data:/data/db -v "$ROOT/tls:/etc/mongo:ro" \
  "$IMAGE" mongod --replSet rs0 --bind_ip_all --keyFile /etc/mongo/keyfile \
  --wiredTigerCacheSizeGB 0.25 --tlsMode requireTLS \
  --tlsCertificateKeyFile /etc/mongo/server.pem --tlsCAFile /etc/mongo/ca.pem \
  --tlsAllowConnectionsWithoutCertificates >/dev/null

shell() {
  docker exec -i -e MONGO_ADMIN_PASSWORD "$NAME" mongosh --quiet \
    --tls --tlsCAFile /etc/mongo/ca.pem --host localhost "$@"
}

wait_for() {
  for _ in $(seq "$READY_ATTEMPTS"); do
    if shell --eval "$1" 2>/dev/null | grep -qx true; then return 0; fi
    sleep 2
  done
  echo "timed out waiting for: $1" >&2
  return 1
}

set -a
. ./admin.env
set +a

wait_for 'db.adminCommand({ ping: 1 }).ok === 1'
shell --eval "rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '$NAME:27017' }] })" >/dev/null
wait_for 'db.hello().isWritablePrimary'
shell >/dev/null <<'JS'
db.getSiblingDB("admin").createUser({
  user: "appwright-admin",
  pwd: process.env.MONGO_ADMIN_PASSWORD,
  roles: ["userAdminAnyDatabase", "readWriteAnyDatabase", "dbAdminAnyDatabase", "clusterMonitor", "backup", "restore"],
})
JS

echo "mongo ready: replica set rs0, admin credentials in $ROOT/admin.env"
