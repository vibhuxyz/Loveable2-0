# V2 — Isolation & Control

> **Goal:** the agent works in its own branch, asks permission before doing anything dangerous,
> shows you exactly what it changed, and cannot hand you code that doesn't compile.
>
> **Status:** 🟡 implemented; backend acceptance proven by automated tests 2026-11-08, UI + live-model walk-through still pending · **Est.** 2 weeks · **Depends on:** [V1](./V1_WEB_APP.md)

---

## Why this version exists

The deck's _"anything left?"_ slide: **git worktrees** and **approvals**. Both are trust
infrastructure. Without them you cannot run two agents at once, you cannot let an agent run
`bash` unattended, and you cannot review what it did before accepting it.

Verification (`tsc`/build/lint) joins them here for the same reason: **never trust generated
code.** A green checkmark that lies is worse than no checkmark.

---

## Engineering question ([D71](../DECISIONS.md))

Moves **Q1** (safe execution) and **Q2** (concurrent isolation).

> How do we run two unreliable agents against one repo so neither can corrupt the other or the
> integration branch — and how do we know a "green" result isn't lying?

- **Invariants to write first** → [INVARIANTS.md](../INVARIANTS.md) "Planned": isolation, approval
  gate, verification gates completion.
- **Baseline:** V1 as it is (single shared workspace). **Measure:** worktree create/merge/remove
  latency vs. directory copy; cost of verify tier 1 per run.
- **Alternatives to weigh in writing:** worktree vs. per-session clone vs. copy-on-write dir;
  approval as loop suspend vs. pre-declared allowlist.
- **Break it:** concurrent edits to the same file in two sessions; kill the API mid-approval;
  merge conflict; injected type error. Record results in `FAILURES.md`.
- **Hand-written:** approval policy and the suspend/resume state machine, verification gate.
  **Generated OK:** diff view UI.

---

## Acceptance test

1. Start **two** sessions on the same project. Both run at the same time. Each edits files;
   neither sees the other's changes. `git branch` shows `agent/session-a`, `agent/session-b`.
2. Ask an agent to run `rm -rf node_modules`. It **stops** and shows an approval prompt with the
   exact command. Approve → it runs and the loop resumes. Deny → it adapts.
3. Open the diff view: a per-file diff of everything the session changed vs `main`.
4. Click **Merge** → the session's branch merges into `main`, the worktree is removed.
5. Force a type error into a generated file. The run shows **red** with the exact `tsc` message
   instead of reporting success.

---

## Architecture

### Sessions become worktrees

```
.workspaces/<projectId>/
├── repo/                      main branch — the integration point
│   └── .git/                  ← shared object store
├── session-a/                 worktree · branch agent/session-a
└── session-b/                 worktree · branch agent/session-b

  git worktree add ../session-a -b agent/session-a main
  … agent works, commits …
  cd repo && git merge agent/session-a
  git worktree remove ../session-a
```

**One Session = one worktree = one branch.** `Session.branch` and `Session.worktreePath`
already exist in the V1 schema for this.

### Approvals suspend the loop

```
  LLM emits tool_call(bash, "rm -rf node_modules")
              │
              ▼
      policy.requiresApproval(tool, args)?
       │                         │
      no                        yes
       │                         │
       ▼                         ▼
   execute            INSERT Approval(status=pending)
       │                         │
       │              emit approval_request ──► SSE ──► UI
       │                         │
       │                    ⏸  loop parks. NOT an in-memory promise —
       │                       the pending state is a DB row.
       │                         │
       │              POST /approval/:id {approve|deny}
       │                         │
       │                 ┌───────┴───────┐
       │                 ▼               ▼
       │             execute        result = "user denied"
       │                 │               │
       └─────────────────┴───────────────┴──► push tool result, resume
```

**Why a DB row and not a promise:** the API can restart, and the person approving may be on a
different device than the one that asked. An in-memory promise breaks both.

### Verification gate

```
   agent finishes a turn
          │
          ▼
   tsc --noEmit ──► build ──► lint ──► (tests)
          │
     ┌────┴────┐
    red       green
     │          │
     │          └──► ✓ report success, allow merge
     │
     └──► structured error ──► shown in UI
                            └─► (V5: fed back for self-healing)
```

---

## TODO

### Slice 1 — Git-backed workspaces

- [x] On project create: `git init` the workspace, commit the template as the initial commit on `main`.
- [x] On session create: `git worktree add <path> -b agent/<sessionId> main`.
- [x] Point the agent's workspace root at the **session's worktree**, not the project root.
      _(`projectFiles.ts` is already keyed per-**project** — `workspaceRoot(projectId)`. V2 widens
      that key from `projectId` to `sessionId`, since a session is now its own directory. Small
      change — **assuming V0 Slice 3 has already exported the function and repointed `PROJECTS_DIR`
      off the deleted `apps/` path.** If that is still outstanding, do it there, not here.)_
- [x] Auto-commit after each agent turn (`agent: <first line of prompt>`) so every turn is a
      revertable checkpoint.
- [x] `DELETE /session/:id` → `git worktree remove` + branch cleanup.
- [x] Handle the ugly cases: dirty worktree on remove, branch name collisions, orphaned worktrees
      after a crash (`git worktree prune` on boot).

### Slice 2 — Diff & merge

- [x] `GET /session/:id/diff` → `git diff main...agent/<id>` parsed into per-file hunks.
- [x] Diff pane in the UI (reuse the file pane; add an "unstaged/changed" filter).
- [x] `POST /session/:id/merge` → merge into `main`, return conflicts if any.
- [ ] Conflict handling: **do not** attempt an auto-resolve in V2. Surface the conflict, let the
      user pick a side. Auto-resolution is a V5 problem.
- [x] `POST /session/:id/revert` → reset the worktree to the last checkpoint commit.

### Slice 3 — Approvals

- [x] `Approval` table: `id, sessionId, messageId, toolName, args(Json), status, createdAt, resolvedAt`.
- [x] Permission policy module:
  - `read_file`, `list_files`, `grep` → never ask
  - `write_file`, `edit_file` → ask in `default` mode, auto in `accept-edits`
  - `bash` → always ask unless `bypass`
  - `git push`, network writes → always ask, no bypass
- [x] Session-level permission mode: `default` | `accept-edits` | `bypass` | `plan` (read-only).
- [x] Loop suspension: when a tool needs approval, persist, emit, and **await** resolution
      (poll the row or use Postgres `LISTEN/NOTIFY`).
- [x] `POST /approval/:id` — approve/deny, resumes the parked loop.
- [ ] UI: an inline approval card in the chat stream — tool name, full args, Approve / Deny /
      "Always allow this tool in this session".
- [x] Timeout policy: park indefinitely, but mark the session `awaiting-approval` so the UI can
      show it in the project list. _(Decide: does a 24h-old approval expire? — open question.)_

### Slice 4 — Verification

- [x] `packages/verify`: run a command in the workspace, capture structured output.
- [x] Checks: `tsc --noEmit` → `bun run build` → `lint`. Each returns `{ ok, errors[] }` with
      file/line/message parsed out — not a raw log dump.
- [x] Run after each agent turn; emit `verification_start` / `verification_result` events.
- [x] UI: a red/green status bar per turn, expandable to the error list, each error clickable to
      the file:line.
- [x] Store the result on the `Message` row so history shows which turns were green.

### Slice 5 — Parallel sessions

- [x] Allow N concurrent runs per project (each in its own worktree).
- [x] Per-project run limit to stop a user starting 20 at once.
- [x] Preview: which session does the iframe show? **Decision: one dev server per session**, on
      its own port, so each session previews its own branch. Record the port on `Session`.
- [x] UI: a session switcher; show which sessions are running / awaiting approval / done.

### Slice 6 — Prove it

- [ ] All five acceptance steps.
- [ ] Kill the API while an approval is pending → restart → the approval is still pending and
      resolvable. _(This is the test that proves approvals aren't in-memory.)_
- [ ] Two sessions edit the **same file** → merge one → merge the second → conflict is surfaced
      cleanly rather than silently clobbering.

---

## Implementation status

Built and covered by `bun test` (typecheck green):

- Worktree per session, pruned on API boot; branch and worktree path stored on `Session`.
- Approvals are DB rows polled by the parked loop; session shows `AWAITING_APPROVAL`.
- Modes: `default`, `accept-edits`, `plan` (denies every non-read tool). `bypass` is rejected with 422 until V3.
- Verification runs after each turn; the result is streamed and saved on the last assistant message.
- Max 3 concurrent runs per project (HTTP 429 beyond that).
- `POST /session/:id/preview` starts a per-session dev server and saves `devPort`.

Known gaps:

- Files, editor and preview panes still read the project's `main` workspace, not the session worktree.
- "Always allow this tool in this session" needs a new column (migration).
- Conflicts are reported and the merge aborted; there is no pick-a-side UI.
- Slice 6, backend level: **run 2026-11-08, 25 pass / 0 fail** (`v2-acceptance`, `v2-approval-diff`, `v2-slice6-proof`, `worktree`, `worktree-busy`) against local Postgres. Covers two isolated sessions, approvals surviving a dead parked loop, per-file diff and merge, conflict surfacing, and the `tsc` error parser. **Not covered:** the same steps driven through the web UI with a real model (e.g. a live `rm -rf node_modules` approval prompt).

---

## Files this version touches

```
NEW  packages/tools/src/*                  worktree add/remove/diff/merge wrappers
NEW  packages/verify/src/*               tsc · build · lint runners + output parsers
EDIT packages/db/prisma/schema.prisma    Approval; Session.branch, worktreePath, mode, devPort
EDIT packages/agent-core/src/loop.ts          approval suspension hook (the ONLY loop change in V2)
NEW  apps/api/src/routes/approval.ts
NEW  apps/api/src/routes/git.ts       diff · merge · revert
EDIT apps/web/src/*                      diff pane · approval cards · verification bar · session switcher
EDIT packages/contracts/src/*            Approval + verification schemas
```

---

## Traps

| Trap                           | Symptom                                                             | Fix                                                                     |
| ------------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Approval state in memory       | Restart loses a pending approval; can't approve from another device | It's a DB row                                                           |
| `projectRoot` still global     | Two sessions write to the same directory                            | Per-session context object                                              |
| Worktrees not pruned           | Disk fills with dead directories; branch name collisions            | `git worktree prune` on boot + cleanup on session delete                |
| Auto-commit swallowing secrets | `.env` committed into the branch                                    | Respect `.gitignore`; never `git add -A` blindly                        |
| Verification too slow          | Every turn waits 40s for a full build                               | `tsc --noEmit` first (fast, catches most); full build only before merge |
| Bypass mode outside a sandbox  | An LLM `rm -rf` on your actual machine                              | `bypass` is only legal in V3 sandboxes — gate it                        |
| Merge auto-resolve             | Silent data loss                                                    | Surface conflicts, never guess                                          |

---

## Concepts to learn here

Git internals (worktrees, refs, the object store, three-way merge) · suspendable/resumable
workflows · capability-based permission models · structured compiler output parsing.
See [LEARNING.md → V2](../LEARNING.md#v2--isolation-trust-and-git).

---

## Definition of done

- [ ] Two agents run in parallel on one repo with zero interference.
- [ ] No destructive tool executes without an explicit, persisted approval (except in `bypass`,
      which is gated off until V3).
- [ ] Every turn has a verification verdict attached.
- [ ] Merging a session back to `main` works from the UI, conflicts included.
