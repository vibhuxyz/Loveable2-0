#!/usr/bin/env bash
set -euo pipefail

DOMAIN=mongo.vibhuxyz.live
ROOT=/opt/appwright-mongo
NAME=appwright-mongo
NETWORK=appwright-data
IMAGE=mongo:7
MONGO_UID=999
MAX_CONNECTIONS=200
READY_ATTEMPTS=30
HOOK=/etc/letsencrypt/renewal-hooks/deploy/appwright-mongo.sh

certbot certonly --nginx --non-interactive --keep-until-expiring -d "$DOMAIN"

cat > "$HOOK" <<HOOK_SCRIPT
#!/usr/bin/env bash
set -euo pipefail
live=/etc/letsencrypt/live/$DOMAIN
install -m 400 -o $MONGO_UID -g $MONGO_UID /dev/null $ROOT/tls/server.pem.next
cat "\$live/fullchain.pem" "\$live/privkey.pem" > $ROOT/tls/server.pem.next
mv $ROOT/tls/server.pem.next $ROOT/tls/server.pem
if [ -n "\${RENEWED_DOMAINS:-}" ]; then docker restart $NAME >/dev/null; fi
HOOK_SCRIPT
chmod 700 "$HOOK"
"$HOOK"
install -m 444 /etc/ssl/certs/ca-certificates.crt "$ROOT/tls/ca.pem"

docker rm -f "$NAME" >/dev/null
docker run -d --name "$NAME" --restart unless-stopped \
  --network "$NETWORK" --network-alias "$DOMAIN" -p 27017:27017 \
  --memory 400m --memory-swap 800m \
  --log-opt max-size=10m --log-opt max-file=3 \
  -v appwright-mongo-data:/data/db -v "$ROOT/tls:/etc/mongo:ro" \
  "$IMAGE" mongod --replSet rs0 --bind_ip_all --keyFile /etc/mongo/keyfile \
  --wiredTigerCacheSizeGB 0.25 --maxConns "$MAX_CONNECTIONS" --tlsMode requireTLS \
  --tlsCertificateKeyFile /etc/mongo/server.pem --tlsCAFile /etc/mongo/ca.pem \
  --tlsAllowConnectionsWithoutCertificates \
  --setParameter tlsWithholdClientCertificate=true >/dev/null

set -a
. "$ROOT/admin.env"
set +a

shell() {
  docker exec -i -e MONGO_ADMIN_PASSWORD "$NAME" mongosh --quiet --nodb "$@"
}

for _ in $(seq "$READY_ATTEMPTS"); do
  if shell --eval "connect('mongodb://$DOMAIN:27017/?directConnection=true&tls=true&tlsCAFile=/etc/mongo/ca.pem').runCommand({ ping: 1 }).ok" 2>/dev/null | grep -qx 1; then break; fi
  sleep 2
done

shell <<JS
const uri = "mongodb://appwright-admin:" + process.env.MONGO_ADMIN_PASSWORD +
  "@$DOMAIN:27017/?authSource=admin&directConnection=true&tls=true&tlsCAFile=/etc/mongo/ca.pem"
const admin = connect(uri).getSiblingDB("admin")
admin.grantRolesToUser("appwright-admin", ["clusterManager"])
const config = admin.runCommand({ replSetGetConfig: 1 }).config
config.members[0].host = "$DOMAIN:27017"
config.version += 1
admin.runCommand({ replSetReconfig: config, force: !admin.runCommand({ hello: 1 }).isWritablePrimary })
admin.revokeRolesFromUser("appwright-admin", ["clusterManager"])
print("member: " + admin.runCommand({ hello: 1 }).me + " primary: " + admin.runCommand({ hello: 1 }).isWritablePrimary)
JS
