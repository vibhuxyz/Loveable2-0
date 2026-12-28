#!/usr/bin/env bash
set -euo pipefail

NAME=appwright-mongo
set -a
. /opt/appwright-mongo/admin.env
set +a

docker exec -i -e MONGO_ADMIN_PASSWORD "$NAME" mongosh --quiet --nodb <<'JS'
const base = "mongo.vibhuxyz.live:27017/?tls=true&tlsCAFile=/etc/mongo/ca.pem&directConnection=true"
const password = process.env.MONGO_ADMIN_PASSWORD
const denied = (run) => { try { run(); return "ALLOWED" } catch (e) { return "denied" } }
print("no password: " + denied(() => connect("mongodb://" + base).getSiblingDB("admin").runCommand({ listDatabases: 1 })))
print("no tls: " + denied(() => connect("mongodb://mongo.vibhuxyz.live:27017/?directConnection=true&serverSelectionTimeoutMS=3000").runCommand({ ping: 1 })))
const admin = connect("mongodb://appwright-admin:" + password + "@" + base + "&authSource=admin")
const probe = admin.getSiblingDB("verify_probe")
probe.createUser({ user: "verify_probe_user", pwd: password, roles: [{ role: "readWrite", db: "verify_probe" }] })
const scoped = connect("mongodb://verify_probe_user:" + password + "@" + base + "&authSource=verify_probe").getSiblingDB("verify_probe")
scoped.items.insertOne({ ok: 1 })
print("own database: " + (scoped.items.countDocuments() === 1 ? "read and write ok" : "FAILED"))
print("other database: " + denied(() => scoped.getSiblingDB("admin").system.users.findOne()))
probe.dropUser("verify_probe_user")
probe.dropDatabase()
JS
