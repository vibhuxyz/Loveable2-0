# V3 deployed acceptance — plan (NOT APPROVED, nothing deployed)

> **Status: proposal only.** No deployment, DNS change, public listener or paid hosting resource
> exists because of this document. Every step below needs explicit approval first. Written
> 2026-11-08 after the local V3 probes ([V3 matrix](./V3_CLOUD_SANDBOX.md#v3-acceptance-matrix)).
> Prices are deliberately **not** estimated here: they have to come from real quotes.

## 1. What this proves

The six acceptance steps in [V3](./V3_CLOUD_SANDBOX.md#acceptance-test), on a real URL:
A signs up from an unfamiliar machine · preview loads from `https://preview-<id>.<domain>` · B
cannot reach A · two simultaneous builds in separate sandboxes · kill a worker mid-run and it
recovers · idle sandbox is reaped and the next message boots a fresh one with files intact.

Local evidence already covers parts of steps 3, 5 and 6 (tenancy probe, worker kill, per-job
sandbox lifecycle). It does **not** cover a public URL, TLS, DNS, real browsers, or the platform
running from images.

## 2. Preconditions (blockers found locally, 2026-11-08)

A public deployment puts untrusted users in front of these. They should be fixed or consciously
accepted before exposure:

| # | Finding | State | Why it matters publicly |
|---|---|---|---|
| B1 | `bash` reads `.env.local` | **Fixed** (`7164e63`, D91) | Gateway token and managed keys no longer enter the workspace or the sandbox upload |
| B2 | Package allowlist bypass | **Partly fixed** (`dae086f`, D92) | Package-manager and nested-shell installs are refused; an explicit `--registry` flag and a direct registry fetch still bypass it, so arbitrary npm packages can still be fetched inside the sandbox until the proxy is out-of-sandbox |
| B3 | Committed turn replayed and double billed | **Fixed** (`c453991`, `f0736af`, D90) | Idempotent turns and a unique billing ledger |
| B4 | Expired-lease worker not fenced | **Fixed** (`f0736af`, D90) | Fencing token on every write, charge and completion |
| B5 | Live-model V0 acceptance not run | Blocked | No funded model key |
| B6 | `169.254.169.254` answers a token-gated Firecracker `401` | Accepted (D89) | Unless E2B says otherwise |

Also required: `SANDBOX_PROVIDER=e2b` enforced at boot in the deployed environment. The `local`
provider shares the host filesystem and network and must never run there.

## 3. Environment

One **staging** environment, separate from anything with real users or data. No production.

| Piece | Proposal | Open decision |
|---|---|---|
| Hosting | One VM running the existing `infrastructure/compose/docker-compose.prod.yml` (api, orchestrator, agent, web) | Provider, region, size |
| Postgres / Redis | Managed instances, private network only | Provider |
| Sandboxes | E2B, `SANDBOX_PROVIDER=e2b`, egress allowlist as in `e2b-provider.ts` | E2B plan limits |
| Domain | A dedicated staging domain with `*.preview.<domain>` wildcard DNS and TLS | Which domain |
| Images | Built from `infrastructure/docker/*`; **not yet built or tested in this repo** | Build and run them locally first |

Slice 7 is unchecked in the version doc, so this plan also depends on building and smoke-testing
the Dockerfiles locally (`docker compose -f infrastructure/compose/docker-compose.prod.yml config`
and a full local boot) before any hosting is bought.

## 4. Public exposure

**Public:** web app, API (`https`), preview wildcard `*.preview.<domain>`, the integration runtime
gateway paths (token-authenticated).

**Never public:** Postgres, Redis, orchestrator, agent health port (3003), E2B API key, any admin
or debug route. Verified by an external port scan after deploy, not by configuration alone.

Limit blast radius: staging invite-only (sign-up disabled except two pre-created test accounts or
an allowlist of emails), basic-auth or IP allowlist in front of the whole site, time-boxed
(for example 48 hours), rate limits on, `bypass` mode off.

## 5. Secrets

Names only; values are generated fresh for staging, stored in the hosting provider's secret store,
never committed, never reused from the dev `.env`:

`AUTH_SECRET`, `SECRETS_ENCRYPTION_KEY`, `DATABASE_URL`, `REDIS_URL`, `E2B_API_KEY`, one funded
model key (currently the Gemini and DeepSeek accounts return HTTP 402), `PUBLIC_API_URL`,
`WEB_APP_URL`, `SANDBOX_PROVIDER=e2b`, optional `VERCEL_CLIENT_ID/SECRET` (skip unless deploy flow
is in scope). After the test: rotate or delete all of them.

## 6. Cost

Cost lines to quote before approval, each with a hard cap set by the owner: VM, managed Postgres,
managed Redis, domain and DNS, E2B sandbox minutes (the platform records `sandboxSeconds` per
session), model tokens, egress. Proposed controls: a spend alert and a hard stop on the model
account, an E2B usage cap, and a calendar date on which everything is destroyed. No numbers are
asserted in this document.

## 7. Test scope and evidence

| Step | How it is evidenced |
|---|---|
| 1 Sign up as A from a clean machine | Screen recording or HAR from a machine without the repo |
| 2 Prompt, sandbox, preview URL | Preview loads from `preview-<id>.<domain>`; `sandboxId` in API logs |
| 3 B cannot reach A | Re-run `apps/api/test/tenancy` against the staging API with real tokens, plus manual sandbox URL check |
| 4 Simultaneous builds | Two accounts, two sandbox ids in logs, both finish |
| 5 Kill a worker mid-run | `docker kill` the agent container; job requeues after the lease; one reply, one charge (depends on B3, B4) |
| 6 Idle reap and fresh boot | Next message boots a new sandbox; files present |

Plus: external port scan, TLS check, and the egress probe re-run against the deployed E2B config.

## 8. Rollback and teardown

1. Revert DNS (or remove the records) so nothing resolves.
2. Stop containers; delete the VM and its disks.
3. Kill all E2B sandboxes (`provider.destroyAll()` or the E2B dashboard) and revoke the key.
4. Take a Postgres snapshot only if evidence is needed, then delete the instance; delete Redis.
5. Rotate or delete every secret in section 5; revoke any OAuth app installs.
6. Confirm nothing is billing: provider invoices and E2B usage the next day.

Abort triggers during the run: any exposed internal port, any cross-tenant read, unexpected model
or sandbox spend, or an unexplained error rate. Any of them means step 1 of teardown immediately.

## 9. Approvals needed before anything happens

- [ ] Hosting provider, region, domain and spend caps approved
- [ ] Decision on B2 (network-layer package policy): build the out-of-sandbox proxy first, or accept and limit to invited test accounts
- [ ] A funded model key supplied
- [ ] Dockerfiles built and smoke-tested locally (no spend)
- [ ] "Go" for the deploy itself, given separately
