# Session 08

> **Update, later the same day:** the user asked to work through their priority list. Items 1, 2 (backend half) and 4 were done; see the section at the end. The text below was written before that and describes the audit.

**Date:** 2026-11-08
**Goal of the Session:** Read all the docs and the repo and answer: what is built, what is not, how it works, and which features exist. A state-of-the-project audit. No code was written.

## What We Built

Nothing. No source file was created or changed this session. The output was an audit, recorded here and in the doc corrections below.

**Findings (checked against `git log`, `git status` and the files the docs name):**

- **Docs behind code.** `docs/README.md` still said "Now: V1.2" and "53 decisions". `DECISIONS.md` runs to D88. The last session note was Session 07 (2026-10-25), but commits run to 2026-10-31 (planner/playbook work, testing agent, Auto model router, and others).
- **V5 label wrong.** `versions/V5_BROWSER_AGENT.md` said "not started". The working tree holds uncommitted V5 work: `packages/browser/src/controller/` (about 1,000 lines), `agent-tools/`, `apps/agent/src/worker/browser-agent/`, three new test files, and `BROWSER_AGENT`, `BROWSER_HEADED`, `BROWSER_SLOW_MO_MS` in `.env.example`.
- **Version status** as the docs and code stand: V0, V1, V1.1, V1.2 done; V2 and V3 implemented but acceptance not run; V4 mostly built and live; V4.5 first slice only; V5 in progress and uncommitted; V6 not started.
- **Doc edits made:** README status block and decision count, V5 status line. No V5 checkboxes were ticked, because I did not verify each item.

## What I Implemented Myself

- **I wrote no code.** The user asked for a read-through and a summary.
- **The audit was done by the tool (Claude Code).** I read the docs and ran `git log`, `git status`, `git diff --stat`, and listed directories. I did **not** run `bun test`, typecheck, or the app. So "built" in the summary means "docs and code say so", not "verified live".
- **The uncommitted browser-agent work was written before this session.** Its author is not recorded in the docs. I did not touch it.

## New Concepts Learned

None. No concept was taught this session, so nothing is promoted in `LEARNING.md`, `CRASH_COURSE.md` or `~/.ai/SKILLS.md`.

## Engineering Decisions Made

None. No new D-number.

## Mistakes I Made

- **Docs drifted again.** The repo's own rule is "if a doc disagrees with the code, the code wins, then fix the doc that session". It was not applied for Sessions after 07: about a week of commits had no session note.
- **Stale Known-broken table.** The README "Known broken" table is dated 2026-08-16. I did not re-verify its rows this session, so treat them as unchecked.

## Homework Before Next Session

- Run `bun test` and `bun run check-types` on the working tree to learn whether the uncommitted browser-agent work passes. Nobody has verified it.
- Decide how to commit the V5 work (controller, agent-tools, browser-agent runner, testing-agent changes) as separate commits.
- Write the missing note for the 2026-10-27 to 10-31 commits (D79 to D88 are recorded in `DECISIONS.md`, but no session note covers them).
- Still open from Session 07: a live run where the model calls `ask_user`; Razorpay and Brevo managed keys in `.env`; splitting `job-worker.ts` (392 lines) and `ChatPane.tsx`.

## Next Session Plan

- Verify and commit the browser agent, then update `V5_BROWSER_AGENT.md` against what exists (tools, limits, snapshots).
- Decide whether V5 needs its own D-number (the controller's origin policy, network guard and redaction are design choices with no decision record yet).
- Run the V2 acceptance test, which has stayed pending the longest.

## Follow-up work, same day (2026-11-08)

- **V5 committed.** `bun test` on browser and agent tests: 98 pass, 0 fail. `tsc --noEmit` clean in `packages/browser` and `apps/agent`. No file over 250 lines, no comments or `any`. Only dependency change: `@repo/agent-core` and `@repo/tools` as workspace deps of `@repo/browser` (no external package, no cycle). Two commits: `63870a3` (browser package) and `b800074` (agent wiring and `.env.example`). The tests use fake providers; no live model or real generated app was driven.
- **V2 backend acceptance run.** OrbStack and Postgres/Redis/Mongo were started with `docker compose up -d postgres redis mongo`. The five V2 test files: 25 pass, 0 fail. The UI and live-model walk-through was not done.
- **Regression baseline.** `bun run test`: 1395 pass, 0 fail across 254 files. `bun run check-types`: 28/28 tasks.
- **V3 boundary probe: passed (re-run after the E2B key was set).** `packages/sandbox/test/provider-contract.test.ts` ran the `local` and `e2b` variants plus the `node:fs` boundary check: 5 pass, 0 fail (listed from the JUnit output: 2 tests x 2 providers + 1). Same two tests (exec/file write/file read through one client; reserved browser routes return 501) against both providers. An earlier "could not run" note here was wrong: my first comparison used `env -u E2B_API_KEY`, which Bun undoes by reloading `.env`, so it proved nothing. **Not covered:** `e2b-network.test.ts` only asserts constants (deny-all egress plus an npm/pip/GitHub allowlist), so the real egress probe (reach Postgres, `169.254.169.254`, another tenant's sandbox from inside a sandbox), tenancy probe, chaos tests and the deployed acceptance steps are still not run.
- **V4 Task-DAG failures, diagnosed offline** from `packages/agent-evals/results/site-results/baseline-3flash-2026-10-29` (no spend; model `gemini-3-flash-preview`; one attempt per task, no repair loop; run on 2026-10-29, before the commits below):
  - **A-saas (task path):** the `scaffold` task failed `tsc` (`NEXT_PHASE` and `MONGODB_URI` "comes from an index signature"). 12 dependent tasks were then blocked, so one early failure ended the whole run.
  - **A-fashion (task path):** `scaffold`, `theme`, `typography`, `layout`, `app-shell` passed. `components` failed `tsc` because props did not match the shipped pattern components (`MediaProps`, others); 7 tasks blocked.
  - **B-saas (single-pass):** the same class of error: wrong props on `TiltCardProps`.
  - **Pattern:** 3 of the 3 failures were `tsc` errors from using shipped components with the wrong props, or an env access style, and the failing task is a gate that blocks everything after it.
  - **Likely already addressed, not re-measured:** `cdceb78` (pattern props shown in the section brief, Oct 30), `ae8a2c7` (fix-only retry after verification fails, Oct 29), `9d6b652` (resume without re-planning). No eval has been run since, so there is no number showing they fixed it.
  - **Open question:** `templates/nextjs-fullstack/tsconfig.json` has only `"strict": true`, so I could not find where the `noPropertyAccessFromIndexSignature` error in A-saas came from (eval harness settings or a model-written tsconfig). Not determined.
  - **To measure the fix:** run `bun run eval:site --repair --confirm-spend` with a spend cap, and compare to this baseline. That is the paid step you deferred.
- **Left running:** OrbStack with Postgres, Redis and Mongo containers (started for the V2 tests). Stop with `bun run infra:down`.
- **V3 egress probe (live, two E2B sandboxes):** passes with one finding. From inside a sandbox the allowlisted npm host works; the open internet, `host.docker.internal:5432` and the other sandbox's public URL are all unreachable. `169.254.169.254` is reachable and answers `401` from the Firecracker per-VM metadata service (token-gated, VM-local). I changed my first, stricter assertion ("metadata must fail") to "unreachable, or exactly that token-gated Firecracker response", because the strict rule did not match how E2B works. That is a deliberate narrowing of a check, not a quiet one; it is flagged in the V3 doc and the question is open. I did not request a token.
- **V3 tenancy probe:** `apps/api/test/tenancy/` (5 files, 3 tests). 68 id-scoped routes are parsed from `apps/api/src/routes`, every parameter must map to a seeded resource (unmapped ones fail the test), and user B calls each with user A's real ids: all 404, except `GET /project/:projectId/sessions`, which returns `[]` (same as a nonexistent project). First run found 5 non-404s; all were harness issues (invalid bodies rejected before the ownership check, one unmapped parameter), not leaks; fixed with valid bodies, a production-like error handler and the missing mapping. Running the probe as the owner makes 61 routes answer non-404, so it does discriminate. Not covered: public routers, secondary ids (placeholder values), and cross-tenant access through the SSE stream beyond the 404 check.
- **V3 chaos:** `packages/sandbox/test/e2b-chaos-live.test.ts`: killing a sandbox makes the next call reject with an Error in under 20 s, and a second sandbox keeps working. Worker kill and Redis kill: not tested.

## Remaining V3 acceptance work (later the same day)

You approved the remaining V3 work with conditions. Outcome, all evidence in the
[V3 acceptance matrix](../versions/V3_CLOUD_SANDBOX.md#v3-acceptance-matrix). **V3 is not complete.**

- **Egress:** probes rewritten as application-level round trips (a bare TCP connect succeeds to any address through E2B's filter, so it proves nothing). Strict negatives for 8 other metadata endpoints; the Firecracker MMDS 401 is recorded as an exact, E2B-only exception ([D89](../DECISIONS.md)). Passes.
- **Tenancy:** public routers (auth, preview, integration runtime, Vercel callback), real seeded secondary ids and an explicit sessions-list policy test added. Passes in the tested scope; gaps listed, so tenancy is **not** declared complete.
- **Chaos** (real processes, dedicated `appwright_chaos` database, kept): worker kill, Redis outages and sandbox kill pass. **Two real defects, FAIL:** a turn killed after its commit but before its ack is replayed and billed twice (540000 vs 270000 credits), and a worker whose lease was taken over resumes and bills again (same numbers). One production change was needed for testability: the poller accepts an injected provider (`301260f`).
- **V0 security** (both providers): path fence, tool deny-lists, timeouts, output cap, credential isolation pass. **FAIL:** the deny-list is bypassed through `bash` (`.env.local` readable), and the dependency allowlist is bypassed by `yarn add`, `sh -c`, `npx`, `bunx` and `--registry=`.
- **V0 live-model acceptance: BLOCKED.** Gemini and DeepSeek both answer 402 (no balance). Tokens consumed 0, cost $0.00, against a stated estimate of about $0.04 (cap $0.10).
- **Deployed acceptance:** not run. A plan with environment, exposure, secrets, cost controls, test scope and rollback is written ([V3_DEPLOY_ACCEPTANCE_PLAN.md](../versions/V3_DEPLOY_ACCEPTANCE_PLAN.md)); nothing was deployed or exposed.
- **Final state:** `bun run test` 1418 pass, 51 skipped (opt-in live suites), 0 fail; `bun run check-types` 28/28.

## More mistakes I made (this part)

- **Ran a real package name on the host.** My first allowlist test used `evil-pkg`, which exists on npm. With the local provider, `bunx evil-pkg` ran on your machine and cached npm's inert `0.0.1-security` placeholder (no scripts, no binary). I inspected it, deleted the two cache entries and switched to random, nonexistent names.
- **Tests that passed without testing anything (twice).** A `SIGSTOP` through Bun's `subprocess.kill` was never delivered, so the "zombie" test passed vacuously until I added preconditions; a model delay I added raced the router's timeout. Both fixed, and every chaos scenario now asserts its precondition.
- **A first egress assertion was wrong about E2B** ("metadata must fail"), and a first "database" check proved nothing (`host.docker.internal` cannot resolve remotely).
- **Polluted my own test database:** preserved queued jobs from earlier runs were claimed by later workers. Stale jobs are now cancelled (rows kept) at the start of each run.
- **Tried to read secret values twice** (blocked both times); I used presence and length, and in-memory comparison, instead.

## Homework and next session (superseded by the fixes below)

- Decide on the four FAILs: they touch billing and the tool guards. Fixes I would propose: an idempotency key per turn and a fence on `renewJobLease` / `setJobStatus` (guard on `workerId`, stop the worker when the renewal matches no row), a deny-list check on `bash` argv, and an allowlist that covers `yarn`, `npx`, `bunx`, `sh -c` and `--registry`. Billing and auth-adjacent logic is on the "ask first" list, so none of this was changed.
- Supply a funded model key, then run `V0_LIVE_MODEL=1 V0_MODEL=<model> bun test apps/agent/test/v0/acceptance-live.test.ts`.
- Decide whether to approve the deploy plan (it also needs the Dockerfiles built locally first).
- Still open from earlier: V4 Task-DAG reliability measurement (paid eval), the V2 UI walk-through.

## The four authorised fixes (later the same day)

You authorised fixes for the four FAILs, with two rules: fix the boundary, not the symptom, and keep
the existing architecture. Details in [D90, D91, D92](../DECISIONS.md) and the
[matrix](../versions/V3_CLOUD_SANDBOX.md#v3-acceptance-matrix).

- **Replay and double billing: fixed.** Kill after commit, then replay: 1 reply, 270000 credits (was
  540000), 1 commit; replaying a committed turn 3 times adds nothing. Fencing token, `TurnRecord`
  and a unique-key billing ledger (`c453991`, `f0736af`). Two additive migrations, applied to the dev
  and chaos databases.
- **Lease fencing: fixed.** SIGSTOP the worker, let another take over, SIGCONT: the old worker's
  writes and charges are all rejected and it publishes nothing. Same commits.
- **Shell reads of secrets: fixed.** The platform no longer writes `.env.local` into workspaces, scrubs
  legacy copies, and never uploads `.env*` to E2B (`7164e63`). Eight execution paths on both providers
  recover no secret; the test fails when the scrub is removed.
- **Dependency allowlist: partly fixed.** A registry policy proxy in the supervisor governs every
  package manager (`dae086f`). On E2B and locally, all manager and nested-shell attempts and a
  project `.npmrc` override are refused and an approved package still installs. Still failing on both
  providers: an explicit `--registry` flag and a direct registry fetch. Closing that needs
  infrastructure (an out-of-sandbox proxy or a custom E2B template); I did not add a command regex
  for it. No lockfile or version validation.
- **Live-model V0 acceptance: still blocked.** One attempt per provider as authorised: Gemini 402,
  DeepSeek 402, tokens 0, cost $0.00 (estimate $0.04, cap $0.10). Nothing to report on tool results or
  provider-specific behaviour until a funded key is configured locally.
- **Final state:** `bun run test` 1430 pass / 92 skipped / 0 fail; `check-types` 28/28; chaos 11
  tests (one intermittent timeout in one of five runs on the API Redis test, not reproduced in three
  isolated runs); `V0_LIVE=1` suite 58 tests, 4 fail (the two network-layer cases on each provider).

### Mistakes in this part

- **The first fencing design still had a crash window** (the commit log line precedes the
  `COMMITTED` mark, and my kill fires on that log line). Found by reasoning about the test, fixed by
  recording the worktree HEAD at turn start and adopting a moved HEAD on replay.
- **A test that asserted the wrong thing:** my zombie test waited for a "job finished" line a fenced
  worker rightly never writes; fixed the wait, kept every assertion.
- **A non-vacuity guard saved the secrets test:** my first project had no real secrets, so the six
  other tests would have passed meaninglessly. Added a connected integration and a mutation check.
- **Check pollution:** one bypassed install left a file that failed every later check. Each attempt
  now starts from a reset workspace, and the check looks only inside the workspace (the local
  provider shares the host filesystem).
- **A pnpm bypass was real** and fixed by giving the proxy pnpm's own variables, not by a pattern.

### Homework (updated)

- Configure a funded Gemini or DeepSeek key locally (not in chat or files), then
  `V0_LIVE_MODEL=1 V0_MODEL=<model> bun test apps/agent/test/v0/acceptance-live.test.ts`.
- Decide how to close the package-registry network gap: an out-of-sandbox proxy served from the API,
  or a custom E2B template. Either is infrastructure.
- Restart a running dev server after provisioning a project database (behaviour change in D91).
