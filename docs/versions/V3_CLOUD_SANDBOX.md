# V3 — Cloud Sandbox

> **Goal:** move execution off your laptop. The agent runs inside a disposable, isolated cloud
> sandbox, one per project, for many users, in parallel.
>
> **Status:** 🟡 local path + E2B adapter wired · NOT COMPLETE: 2 FAIL (package registry at the network layer), 1 BLOCKED, deployed acceptance NOT TESTED (see the acceptance matrix) · **Depends on:** [V2](./V2_ISOLATION_AND_CONTROL.md)
>
> **Run locally:** `bun run infra:up` → fill `.env` from `.env.example` (set `EXECUTION_MODE=sandboxed`,
> `SANDBOX_PROVIDER=local|e2b`) → `bun run db:migrate` → `bun run dev:v3` (api + web + agent worker).
> E2B needs `E2B_API_KEY` from https://e2b.dev.

---

## Engineering question ([D71](../DECISIONS.md))

Moves **Q1**, **Q3** (recovery from partial execution).

> How many concurrent agent runs can one orchestrator hold, what happens when 10% of workers die
> mid-task, and how do we guarantee no task executes twice or is lost?

- **Baseline first (hand-built):** in-process queue → worker with lease + heartbeat + bounded retry,
  *before* adopting BullMQ/pg-boss (O3). Measure throughput, p50/p95/p99 dispatch latency, and at
  1×/2×/5×/10× concurrent runs.
- **Then compare** against the chosen production queue: what guarantee did it add, what did it cost.
- **Failure experiments** (→ `FAILURES.md`): kill worker mid-tool-call · stop heartbeats · expire
  lease · network partition to sandbox · partial artifact. Record detection time, recovery time,
  duplicate executions, lost work.
- **Invariants:** single owner per task, expired lease recoverable, checkpoint restore invalidates
  later transcript (D44), budget seat-hold (D45) — see [INVARIANTS.md](../INVARIANTS.md).
- **Hand-written:** lease manager, heartbeat, retry/idempotency, dispatch gates.
  **Hybrid:** E2B adapter, Redis/Postgres plumbing.

---

## Why this version exists

This is **the** architectural pivot — the difference between "a coding agent" and "a product".

Three forcing functions:

1. **Security.** An LLM writing `bash` is arbitrary remote code execution. In V0–V2 that
   executes on your machine, as you, with your `~/.ssh` and your `~/.aws`. That is fine for a
   solo dev tool and unacceptable the moment a stranger can sign up.
2. **Availability.** A build must not stop because your laptop slept.
3. **Concurrency.** One machine = one build. A product needs N.

```
        V0–V2                                    V3
┌─────────────────────────┐          ┌─────────────────────────┐
│ API process             │          │ API   (never executes)  │
│   └── agent loop        │          └────────────┬────────────┘
│         └── bash        │                       ▼
│               └── YOUR  │                  ┌─────────┐
│                   DISK  │                  │  Queue  │
└─────────────────────────┘                  └────┬────┘
                                                  ▼
                                          ┌───────────────┐
                                          │ Sandbox Mgr   │
                                          └───────┬───────┘
                                    ┌─────────────┼─────────────┐
                                    ▼             ▼             ▼
                                Sandbox A     Sandbox B     Sandbox C
                                 worker+agent  worker+agent  worker+agent
```

---

## Acceptance test

1. Deployed at a real URL. Sign up as **user A** from a machine that has never seen this repo.
2. Create a project, send a prompt → a sandbox boots → the agent works inside it → the preview
   loads from `https://preview-<id>.<domain>` (not `localhost`).
3. Sign up as **user B**. User B cannot see, read, or reach user A's project or sandbox.
4. Start builds from both accounts simultaneously → both run, in separate sandboxes.
5. **Kill a worker mid-run.** The job requeues, the user sees a reconnect, and the run finishes.
6. Idle a project for the timeout → the sandbox is reaped → next message boots a fresh one and
   the project files are still there.

---

## Architecture

```
   Browser ──https/SSE──► API Gateway ──────► Postgres
                              │  auth · validate · fan-out
                              ▼
                        Orchestrator          job state machine
                              │
                              ▼
                            Queue             back-pressure
                              │
                              ▼
                        Sandbox Manager       provision · pool · reap
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
        ┌───────────┐   ┌───────────┐   ┌───────────┐
        │ SANDBOX   │   │ SANDBOX   │   │ SANDBOX   │
        │  worker   │   │  worker   │   │  worker   │
        │    │      │   └───────────┘   └───────────┘
        │  agent ───┼──► LLM
        │    │      │
        │  fs/bash/ │
        │  git      │
        │    │      │
        │  dev srv ─┼──► preview-<id>.domain
        └─────┬─────┘
              │ snapshot
              ▼
        Object storage
```

### Job state machine (the Orchestrator's job)

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> provisioning: worker claims
    provisioning --> running: sandbox ready
    running --> awaiting_approval: tool needs approval
    awaiting_approval --> running: resolved
    running --> verifying: turn complete
    verifying --> running: more tasks
    verifying --> succeeded: all green
    running --> failed: unrecoverable
    provisioning --> queued: provision failed (retry ≤3)
    running --> queued: worker died (requeue)
    queued --> cancelled: user cancels
    running --> cancelled: user cancels
    succeeded --> [*]
    failed --> [*]
    cancelled --> [*]
```

Every transition is persisted. **A worker dying is an ordinary transition, not an exception** —
that is what makes acceptance step 5 pass.

---

## TODO

### Slice 1 — Sandbox abstraction

**The boundary is HTTP, not a TypeScript interface**
([D22](../DECISIONS.md#decision-22-the-sandbox-boundary-is-an-http-contract-not-a-typescript-interface--active-target-v3-shapes-v0)).
A sandbox is a box that serves a fixed API. `SandboxProvider` is the **client** for that API.

- [x] `packages/sandbox` contract — Zod wire contract, versioned `/v1/...` (`src/contract/`).

```ts
// the box serves these. Nothing else may cross the boundary.
POST /v1/exec         { argv: string[]; cwd?; timeoutMs? }  → { stdout, stderr, code }
POST /v1/files/read   { path }                              → { content, truncated }
POST /v1/files/write  { path, content }                     → { ok }
POST /v1/git/clone|commit|push                              → { sha? }
GET  /v1/events?afterSeq=N                                  → SSE, ordered
GET  /v1/health                                             → { ok, leaseExpiresAt }
POST /v1/browser/*                                          → 501 until V5 — RESERVE THE ROUTE NOW
```

```ts
interface SandboxProvider {
  create(opts: { projectId: string; snapshot?: string }): Promise<Sandbox>;
  destroy(id: string): Promise<void>;
}
interface Sandbox {
  id: string;
  baseUrl: string; // ← the boundary. Everything goes through here.
  snapshot(): Promise<string>; // → object-storage key
  exposePort(port: number): Promise<string>; // → public preview URL
}
```

- [x] `packages/sandbox/supervisor/` — server inside the box; path fence enforced on the inside.
- [x] **`LocalSandboxProvider`** — same supervisor as a child process on this machine.
- [x] **`E2BSandboxProvider`** — same supervisor, E2B box ([D25](../DECISIONS.md#decision-25-e2b-is-the-sandbox-provider--active-target-v3-closes-o1)).
      Swap with `SANDBOX_PROVIDER=local|e2b` via `createSandboxProviderFromEnv()`.
- [ ] **Do not build a Firecracker adapter at V3.** It needs Linux + KVM, and it drags in rootfs
      images, a kernel, `jailer`, CNI networking, and capacity scheduling. Deferred with two
      explicit reopen triggers — see D25.
- [ ] Swap by config. **Test it:** run the full V0 acceptance test against `local`, then against
      `e2b`, with only an env var changed. If anything in `packages/agent-core` imports `node:fs`,
      the boundary has already leaked.
- [ ] Reserve `POST /v1/browser/*` returning `501`. One line now; a two-sided protocol migration
      at V5 otherwise ([D20](../DECISIONS.md#decision-20-the-browser-agent-drives-by-meaning-not-pixels--active-target-v5)).

### Slice 2 — Move the agent into the sandbox

- [x] Decide the split (**recommended:** worker outside, tools execute inside) — decision stands,
      not yet re-implemented:

| Option           | Agent runs         | Tools run            | Trade-off                                   |
| ---------------- | ------------------ | -------------------- | ------------------------------------------- |
| A — thin sandbox | on the worker      | RPC into the sandbox | Simple; one round-trip per tool call        |
| B — fat sandbox  | inside the sandbox | inside               | Fast; the sandbox needs LLM keys and egress |

**Take A for V3.** Latency per tool call is tens of milliseconds and irrelevant next to LLM
latency; keeping API keys out of an environment that runs LLM-authored code is worth far more.

- [x] Every filesystem/bash tool routes through `Sandbox.exec` / `readFile` / `writeFile` via `SandboxRuntime`.
- [x] Git worktrees (V2) live **inside** the sandbox workspace uploaded/mounted into the box.

### Slice 3 — Queue + Orchestrator

- [x] Pick a queue. Hand-built `MemoryQueue` baseline first ([D71](../DECISIONS.md)) with lease + heartbeat + bounded retry; ready for BullMQ on Redis.
- [x] `apps/orchestrator` owns the job state machine (`job-machine.ts`), lease manager (`lease-manager.ts`), and dispatcher (`dispatcher.ts`).
- [x] `apps/agent` claims Jobs from Postgres (`claimNextJob` + lease) and runs `executeAgentJob` inside sandboxes.
- [x] Job payload is an **id, not a blob** — `{ jobId, sessionId }`. The worker reads state from
      Postgres. Fat payloads go stale the moment anything else writes.
- [x] Heartbeats: a worker renews a lease every N seconds; a missed lease requeues the job.
- [x] Idempotency: message writes keyed on `(sessionId, seq)` in the agent persist path.
- [x] Cancellation: `POST /conversation/:id/stop` → Redis cancel flag → agent loop aborts → sandbox torn down.
- [x] **Checkpoint after completed work** via git commit in the worker (`checkpointSession`).
- [ ] Recovery path: fresh sandbox → restore from the last pushed commit → DAG resumes at the first
      non-green node. Test it by killing a sandbox mid-run, not by reasoning about it.
- [x] **Wall-clock cap per sandbox** (`maxWallClockMs` / `WALL_CLOCK_CAP_MS` on provider + worker).

### Slice 4 — Streaming across process boundaries

- [x] Worker publishes agent events to Redis pub/sub (`session:<id>`) via `@repo/cache`.
- [x] API subscribes and forwards to connected SSE clients.
- [x] Worker **also** batches writes into Postgres (durable path) — hot path and durable path
      stay separate.
- [x] Reconnect still works via `?afterSeq=N` from V1, now reading from Postgres.

```
sandbox ─events─► worker ─┬─pub/sub──► API ──SSE──► browser     (hot, lossy, fast)
                          └─batch────► Postgres                  (durable, ordered)
```

### Slice 5 — Auth & multi-tenancy

- [x] Auth: email/password + argon2id + JWT (`@repo/auth`). Hosted IdP still optional later.
- [x] `User` already exists in `packages/db`. `Project.userId` **non-null**.
- [x] Ownership via `apps/api/src/ownership.ts` — every project-scoped route filters by `userId`.
- [x] Ownership check on: project, session, message, approval, preview URL.
- [x] Preview URLs use unguessable `previewToken` (`/preview/:token`).
- [x] Rate limits per user: conversation requests/min + concurrent sandboxes (`rate-limit.ts`).

### Slice 6 — Sandbox lifecycle & cost

- [ ] Warm pool: keep K sandboxes pre-booted. Cold start is the single biggest latency cost.
- [x] Idle reaping / restore: no separate mechanism needed — a sandbox lives for exactly one job
      and is destroyed in `executeAgentJob`'s `finally`, every time. The project files live in the
      host-mounted worktree (Local) or get re-uploaded (E2B), not in the sandbox itself, so the
      next message always gets a fresh sandbox with the same files, with nothing to restore.
- [x] Wall-clock cap enforced (`maxWallClockMs`); CPU/memory/disk caps are not — Local has no
      OS-level isolation to cap them with, and E2B's own container limits aren't configured here.
- [x] Egress policy for E2B (`EGRESS_ALLOWLIST` in `e2b-provider.ts`: npm/pip/GitHub only). Local
      has none — the sandboxed process shares the host's network, same as V0-V2.
- [x] **No production credentials inside a sandbox** — `buildExecEnv` in the supervisor passes an
      explicit allowlist (`PATH`, `HOME`, …), not the worker process's full `process.env`, so
      `DATABASE_URL`/`AUTH_SECRET`/`OPENAI_API_KEY` never reach LLM-authored `bash`.
- [x] **Cost telemetry per project: sandbox-minutes + tokens**, rolled onto `Session`/`Project`.
      **Load-bearing, not nice-to-have** — this is the instrument that fires D25's first reopen
      trigger. Without it, "should we move off E2B?" stays a preference argument forever.

### Slice 7 — Deploy the platform itself

- [ ] Dockerise `apps/api`, `apps/orchestrator`, `apps/agent`.
- [ ] Managed Postgres + Redis.
- [ ] Wildcard DNS + TLS for `*.preview.<domain>`.
- [ ] Health checks, structured logs with `sessionId`/`jobId` on every line, an error tracker.
- [ ] A staging environment. You will need somewhere to break things.

### Slice 8 — Prove it

- [ ] All six acceptance steps, on the deployed environment.
- [ ] Deliberate tenancy probe: as user B, call every route with user A's ids. Every one 404s. _(PARTIAL 2026-11-08: passes in the tested scope, gaps listed in the [matrix](#v3-acceptance-matrix); not complete.)_
- [ ] Chaos: kill a worker, kill a sandbox, kill Redis. Confirm each degrades rather than corrupts. _(Run 2026-11-08: sandbox kill, worker kill mid-run, kill after commit, expired-lease resume and Redis outages all pass after the fencing and idempotency fixes; blueprint-run recovery, SSE and Postgres outages are not tested; see the [matrix](#v3-acceptance-matrix).)_
- [ ] **Boundary probe** _(partial 2026-11-08: provider contract test passes on `local` and `e2b`, agent-core has no `node:fs` import, and the V0 security suite ran on both; the live-model V0 acceptance run is BLOCKED by 402 responses from both model accounts)_: run the V0 acceptance test against `SANDBOX=local`, then `SANDBOX=e2b`,
      changing nothing but the env var. Then `grep -r "node:fs" packages/agent-core` — it must be
      empty ([D22](../DECISIONS.md#decision-22-the-sandbox-boundary-is-an-http-contract-not-a-typescript-interface--active-target-v3-shapes-v0)).
- [x] **Egress probe** _(2026-11-08, `packages/sandbox/test/e2b-egress-live.test.ts`, two live sandboxes, revised probes pass)_: from inside a sandbox, try to reach the control-plane Postgres, the metadata endpoint (`169.254.169.254`), and another tenant's sandbox. **Result:** the open internet, other metadata endpoints, a Postgres handshake to external hosts, and another sandbox are all unreachable; `169.254.169.254` answers only the token-gated Firecracker MMDS 401, an accepted exception ([D89](../DECISIONS.md)). Limits: a bare TCP connect succeeds anywhere (probes use application-level round trips) and the localhost control-plane database cannot be targeted from a remote sandbox. See the matrix.

---

## V3 acceptance matrix

> **V3 is NOT complete** (updated after the four authorised fixes: 2 FAIL remain, both network-layer package-registry cases; 1 BLOCKED; deployed acceptance NOT TESTED). States: **PASS** (ran, passed, evidence below) · **FAIL** (ran, failed) ·
> **BLOCKED** (cannot run, reason given) · **NOT TESTED**. "PASS" is always for the scope in the
> Evidence column, nothing wider. Written 2026-11-08 on the final tree: `bun run test` 1430 pass /
> 92 skipped (opt-in live suites) / 0 fail, `bun run check-types` 28/28; `bun run chaos` 11 tests; `V0_LIVE=1` suite 58 tests, 4 fail. Live suites are opt-in:
> `bun run chaos` and `V0_LIVE=1 bun run v0:live` (both in `apps/agent`), `V0_LIVE_MODEL=1` for the
> model run. Chaos runs use a dedicated `appwright_chaos` database, kept for inspection; raw
> evidence JSON is in `apps/agent/test/chaos/results/`. Plan for the deployed half:
> [V3_DEPLOY_ACCEPTANCE_PLAN.md](./V3_DEPLOY_ACCEPTANCE_PLAN.md).

### Security boundaries

| Boundary | State | Evidence (test, what it proves, limits) |
|---|---|---|
| E2B egress: allowlist works | PASS | `packages/sandbox/test/e2b-egress-live.test.ts`, two live sandboxes; `registry.npmjs.org` reachable (positive control) |
| E2B egress: open internet and other sandbox blocked | PASS | Non-allowlisted hosts answer no Postgres handshake; other sandbox's public URL unreachable. A bare TCP `connect()` succeeds to any address (the filter completes the handshake), so probes use application-level round trips |
| E2B egress: metadata endpoints | PASS (exception) | 8 other metadata endpoints unreachable. `169.254.169.254` answers only the token-gated Firecracker MMDS 401; accepted as [D89](../DECISIONS.md). No token requested |
| E2B egress: control-plane database | NOT TESTED | The dev Postgres is on localhost, so a remote sandbox cannot be pointed at it. Covered indirectly: Postgres handshake to 5 external hosts gets no reply, and a local responder proves the probe works |
| Tenancy: authenticated routes | PASS (scope) | `apps/api/test/tenancy/tenancy-probe.test.ts`: 68 id-scoped routes, user A's real ids (project, session, run, blueprint, approval, asset request, slot, task, attachment, integration, screenshot file); user B gets 404 on all. Owner mutation: 70 routes reach handlers, so the probe discriminates |
| Tenancy: project sessions list | PASS (policy) | `sessions-policy.test.ts`: non-owner gets `[]`, identical to a nonexistent project, never A's session id. Policy: empty list, not 404 |
| Tenancy: public routers | PASS (scope) | `public-routers.test.ts`: login wrong password = unknown user (same status and body); auth routes reject missing, garbage and `alg=none` tokens; preview 404s unknown, truncated and altered tokens; gateway 401/403 and token scoping and rotation; webhook invalid headers 400 and real project = nonexistent project; Vercel callback rejects no code, forged, tampered and expired state |
| Tenancy: remaining gaps | NOT TESTED | Vercel deployment id (remote id, no local entity, placeholder used); valid-state Vercel callback; Razorpay webhook with a valid signature; SSE stream contents; unknown-user login skips password hashing (a timing difference, read in code, not measured). **Do not call tenancy complete.** |
| Path restrictions | PASS | `apps/agent/test/v0/security-live.test.ts`, both providers: `..`, absolute paths and a planted symlink refused by the sandbox; `read_file`/`write_file` deny `.env`, `.git/`, `id_rsa`, `*.pem` spellings |
| Platform credentials unreachable from sandbox processes | PASS (scope) | `apps/agent/test/v0/secrets-live.test.ts`, 7 tests, real project with a real gateway token (non-vacuity asserted). Fix: the platform no longer writes `.env.local` into workspaces (the dev server gets env through its process environment), legacy platform lines are scrubbed, and `.env*` is never uploaded to E2B ([D91](../DECISIONS.md)). Tried via `cat`, `sh`, `bash`, Node, Python, a symlink, recursive grep, `/proc/self/environ` and the file tools: no secret value visible on `local` or `e2b`. Mutation check: without the scrub, 3 tests fail. Limits: `local` shares the host filesystem, so a path the model already knows outside the workspace is still readable; platform secrets still exist in the DB and in worker and API process environments |
| Dependency allowlist | **PARTIAL** | Registry policy proxy in the supervisor ([D92](../DECISIONS.md)); `dependency-policy-live.test.ts` (outcome-based, real unapproved package `is-number`, approved `zod` as a control, workspace reset per attempt) and `package-policy.test.ts` (8 tests, fake upstream). **PASS** on both providers: approved install works; `npm install`, `npm i --save`, `yarn add` (e2b), `pnpm add` (local), `bun add` and `bunx` (local), `npx`, `sh -c`, nested shells in another directory, and a project `.npmrc` naming another registry are all refused by the proxy; the bash tool path too. **FAIL** on both: an explicit `--registry=<real registry>` flag installs an unapproved package, and the registry can be fetched directly (`curl`), because E2B's egress allowlist includes the registry and an in-sandbox proxy cannot be a boundary against a process with `sudo`. Not done: lockfile and version validation; packages that approved packages depend on are allowed. Closing the gap needs an out-of-sandbox proxy or a custom E2B template (see the deploy plan) |
| Process execution limits | PASS | Both providers: `sleep 60` with a 2 s timeout returns in under 20 s with non-zero exit; a 2 MB output flood is capped below 16 KB in the tool result |
| Credential isolation | PASS | Both providers: `env` inside the sandbox shows neither a canary nor the value of any host variable named like KEY/SECRET/TOKEN/PASSWORD/DATABASE_URL/REDIS_URL (compared in memory, never printed) |
| E2B host filesystem and user | PASS | A host-only file is unreadable inside the sandbox; commands run as non-root |
| `local` provider as a boundary | NOT A BOUNDARY | Characterised: a local command reads a host file outside the workspace. Network not probed (documented as shared). Do not use `local` for untrusted users |

### Reliability and recovery (`bun run chaos`: real worker processes, real Postgres, local sandbox, scripted fake model, lease 12 s)

| Scenario | State | Evidence |
|---|---|---|
| Kill -9 during execution | PASS | Lease reaped and job requeued 12.6 s after the kill, terminal 13.2 s after; `retryCount` 1; one reply, one commit; credits spent identical to an undisturbed run (270000); retry found the workspace `intact` |
| Kill -9 after the turn commit, before the ack | PASS (fixed) | Was FAIL (2 replies, credits 540000 vs 270000). Now: exactly 1 reply, 270000 credits, 1 commit; the recovered job logs `replayed a committed turn without re-executing or re-billing it`. `turn-idempotency.test.ts`: replaying a committed turn 3 times adds no message, ledger row or commit; a crash between the git commit and the turn record is detected from the worktree and adopted. Evidence: `chaos/results/2026-11-07T20-18-37-296Z` (after) vs `2026-11-07T19-55-17-388Z` (before) |
| Expired-lease worker resumes (SIGSTOP/SIGCONT) | PASS (fixed) | Was FAIL. Now: the old worker resumes, every write is rejected by the fencing token (`worker lost the job lease; it did not acknowledge or publish a result`), credits stay 270000, owner stays `w2`. `turn-idempotency.test.ts`: a stale token cannot pass the fence or be charged; the ledger refuses a duplicate usage event (unique key) |
| Unrelated run during a worker death | PASS | Finished 1.1 s after the kill, once, correctly billed, while the dead worker's job was still `RUNNING` under its lease |
| Checkpoint persistence | PASS (scope) | The turn's git commit survived the kill. Not tested: the remote restore path (`CHECKPOINT_REMOTE_URL`) |
| Credit reservation reconciliation | NOT IMPLEMENTED | There is no reservation or seat hold: credits are consumed per usage event. What exists is the append-only ledger (`BillingEntry`, unique on job, fencing token and sequence) written in the same transaction as the balance change and the fence check, plus `ledgerTotalForJob` to reconcile a job's charges against the balance. A pre-hold model (D45) remains design only |
| Redis down for the whole run | PASS | Job completed from Postgres alone: `SUCCEEDED`, 1 reply, 1 commit |
| Redis killed mid-run, restarted 6 s later | PASS | `SUCCEEDED`, `retryCount` 0, 1 reply, billing equal to control; 15 Redis-related log lines |
| New job after Redis returns | PASS | Completed normally |
| API policy during a Redis outage | PASS (1 intermittent failure) | `apps/api/test/chaos/redis-policy.test.ts`: login still answers 401 (fails open, 173 ms measured), gateway answers 503 `RATE_LIMIT_UNAVAILABLE` (fails closed, 1.1 s), both recover. Once in 5 runs, immediately after other Redis restarts, a request exceeded my 5 s timeout; not reproduced in 3 isolated runs. Timeout now 30 s and latency is logged |
| Kill an E2B sandbox | PASS | `e2b-chaos-live.test.ts`: next call rejects with an Error in under 20 s; another sandbox keeps working |
| Blueprint `Run`/`Task` recovery under process kill | NOT TESTED | Covered only by existing in-process tests (`apps/orchestrator/test`); fenced task attempts exist but were not killed |
| SSE clients across a Redis outage; Postgres outage | NOT TESTED | |

Caveats: chaos workers use the real poller and `executeAgentJob` with the local sandbox and a
scripted model, so these runs do not exercise E2B. Post-run steps log `FakeProvider: script
exhausted` identically in control and chaos runs; the measured effects are unaffected.

### Functional acceptance

| Item | State | Evidence |
|---|---|---|
| Provider contract on `local` and `e2b` | PASS | `provider-contract.test.ts`, 5 tests, both variants plus the `node:fs` import ban on agent-core |
| V0 acceptance (two chained tool calls, unattended) on both providers | **BLOCKED** | `acceptance-live.test.ts` is ready and was re-run on 2026-11-08 under your authorisation (estimate about $0.04, hard cap $0.10, one attempt per provider, no retries). Gemini returned HTTP 402 (prepaid credits depleted), DeepSeek returned 402 (insufficient balance), both before any model turn. Tokens consumed 0, cost $0.00. Tool-execution and provider-specific results cannot be recorded until a funded key is configured locally |
| Acceptance steps 1 to 6 on a deployed URL | NOT TESTED | Plan only, awaiting approval: [V3_DEPLOY_ACCEPTANCE_PLAN.md](./V3_DEPLOY_ACCEPTANCE_PLAN.md) |

### What blocks calling V3 done

- **FAIL, network layer:** an explicit `--registry` flag and a direct fetch bypass the package policy on both providers. Needs an out-of-sandbox registry proxy (an authenticated API route, with the sandbox's egress allowlist reduced to that host) or a custom E2B template (proxy as another uid, uid-scoped egress rules, no `sudo`). Both need infrastructure and a decision.
- **BLOCKED:** live-model V0 acceptance (no funded model key).
- **NOT TESTED:** deployed acceptance, remaining tenancy gaps, blueprint-run recovery, SSE and Postgres outages, lockfile and version validation.
- **Fixed with evidence:** replay and double billing, lease fencing, platform secrets reachable from shell. Fixed in `c453991`, `f0736af`, `7164e63`; the registry proxy is `dae086f`.
- **Changes to know about:** two additive migrations (`20261108120000_add_job_fencing_turn_record_billing_ledger`, `20261108121000_add_turn_record_base_sha`) applied to the dev and chaos databases; host-side builds no longer see platform runtime env through a `.env.local` file (the dev server still gets it through its process environment); after provisioning a project database a running dev server needs a restart to see it; `@repo/sandbox` takes an optional `packageAllowlist`, which the agent worker passes from `@repo/contracts`. Incident noted earlier: an allowlist test once ran a real npm package name on the host (inert placeholder, removed); tests now use `is-number` only inside sandboxes where installs are policy-checked, and random names elsewhere.

---

## Files this version touches

```
NEW  packages/sandbox/src/*             SandboxProvider port + local & E2B adapters
EDIT apps/orchestrator/src/index.ts     EMPTY → job state machine
EDIT apps/agent/src/index.ts           EMPTY → job consumer + agent driver
EDIT apps/api/src/*                  auth middleware, ownership checks, enqueue instead of execute
EDIT packages/agent-core/src/tools/*         tools execute via Sandbox, not node:fs
EDIT packages/db/prisma/schema.prisma   Sandbox, Job; Project.userId non-null
NEW  infra/                             Dockerfiles, compose, deploy config
```

---

## Traps

| Trap                              | Symptom                                                                | Fix                                                                                                                                                                                                |
| --------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership check per route         | One forgotten route = full cross-tenant read                           | Repository layer that requires `userId`                                                                                                                                                            |
| Fat job payloads                  | Worker acts on stale state                                             | Pass ids; read from the DB                                                                                                                                                                         |
| No idempotency                    | Requeue duplicates half the transcript                                 | Idempotent writes keyed on `(sessionId, seq)`                                                                                                                                                      |
| Guessable preview URLs            | Strangers browsing user projects                                       | Random ids + auth gate                                                                                                                                                                             |
| Secrets in the sandbox            | LLM-written code exfiltrates your keys                                 | Proxy pattern; scoped short-lived tokens only                                                                                                                                                      |
| No wall-clock cap                 | One runaway loop bills you all weekend                                 | Hard timeout + kill                                                                                                                                                                                |
| Cold start on every message       | 30s before the first token                                             | Warm pool + snapshot restore                                                                                                                                                                       |
| Cloud provider first              | Debugging cloud latency _and_ your own bugs at once                    | Ship `LocalSandboxProvider` first                                                                                                                                                                  |
| **Boundary leaks**                | A tool imports `node:fs` "just this once"; swap-by-config quietly dies | HTTP contract ([D22](../DECISIONS.md#decision-22-the-sandbox-boundary-is-an-http-contract-not-a-typescript-interface--active-target-v3-shapes-v0)) + a lint rule banning `node:fs` in `agent-core` |
| **Unversioned contract**          | Supervisor and caller deploy out of step; every sandbox 400s           | `/v1/` prefix from the first commit                                                                                                                                                                |
| **Building Firecracker yourself** | Six weeks of hosting work, zero product progress                       | E2B. Rule 5: you have not felt this limitation yet                                                                                                                                                 |

---

## Concepts to learn here

Container/microVM isolation · job queues & at-least-once delivery · idempotency · distributed
state machines · multi-tenancy & row-level isolation · pub/sub fan-out · lease/heartbeat
patterns · cost modelling. See [LEARNING.md → V3](../LEARNING.md#v3--distributed-systems--isolation---the-wall).

---

## Definition of done

- [ ] No agent-authored code executes on the API host. Ever.
- [ ] A stranger can sign up and build something without touching your machine.
- [ ] Killing any single worker loses no user-visible work. _(Evidence 2026-11-08 for local workers with a scripted model: kill mid-run and kill after commit both end with one reply and one charge. Not ticked: not yet shown on E2B with a real model, nor on a deployed environment.)_
- [ ] Cross-tenant probes all fail.
- [ ] Sandbox spend per project is measurable.
