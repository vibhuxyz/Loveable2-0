# Learning — the path and the log

> **The path**: what each version forces you to learn, and how you know you actually know it.
> **The log**: what has genuinely stuck.
>
> Rule: learn a concept **when the version needs it**, not in advance. Concepts learned without a
> problem attached don't stick, and half of what you'd pre-learn turns out to be unnecessary.
>
> Bar for "mastered": you can explain it to someone else **and** you have shipped code that depends
> on it. Reading about it doesn't count.

---

# Part 1 — The path

## The curve

```
 difficulty
     ▲
     │                                                    ╭──── V5 autonomy
     │                                          ╭─────────╯     evals · ops · deploy
     │                                 ╭────────╯  V4 planning
     │                                 │           IR · DAG · determinism
     │                    ╭────────────╯  V3 distributed  ◄── THE HARD ONE
     │           ╭────────╯               isolation · queues · tenancy
     │      ╭────╯  V2 git + trust
     │   ╭──╯  V1 persistence + streaming
     │ ╭─╯  V0 the loop
     └─┴───────────────────────────────────────────────────────► time
```

**V3 is the wall.** V0–V2 are application programming — hard, but familiar. V3 is distributed
systems: partial failure, idempotency, isolation, multi-tenancy. Budget extra time and expect the
first design to be wrong.

---

## V0 — The Loop

_Version:_ [V0_AGENT_LOOP.md](./versions/V0_AGENT_LOOP.md)

| Concept                              | Why V0 forces it                                                                                                                                                                          | You know it when…                                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Function calling / tool use**      | The LLM cannot touch a file; it can only ask. The whole agent is that request/response protocol                                                                                           | You can explain what the model actually returns for a tool call, byte for byte, and why `toolCallId` matters |
| **The agentic loop**                 | The deck's central bug: `if` vs `while`. Everything else is scaffolding                                                                                                                   | You can state the loop's exit condition without looking                                                      |
| **Streaming (SSE, async iterables)** | Tokens must appear as generated, not after 40s                                                                                                                                            | You can consume an async iterable and re-emit it without buffering the whole thing                           |
| **Provider abstraction**             | OpenAI/Anthropic/Gemini disagree on tool-call shape                                                                                                                                       | You can add a third provider by writing only an adapter                                                      |
| **Zod → JSON Schema**                | Tool definitions must be typed in TS _and_ described to the model                                                                                                                         | One schema, both uses, no drift                                                                              |
| **Context-window management**        | A 4 MB file in a tool result kills the run                                                                                                                                                | You truncate every tool result on the way into history, by default                                           |
| **Prompt injection**                 | The agent reads files; a file can contain instructions ([D23](./DECISIONS.md#decision-23-everything-the-agent-reads-is-untrusted-input--active-target-v0-slice-3))                        | You can explain why wrapping tool results is a _mitigation_ and the fence is the actual _defence_            |
| **Supply-chain risk**                | The model names packages; squatters own the invented names ([D24](./DECISIONS.md#decision-24-the-agent-may-not-install-packages-it-invented--active-target-v4-enforced-in-v0s-bash-tool)) | You can say what `postinstall` does and why `--ignore-scripts` is the default                                |

**Deliberate exercise:** before writing anything, read `ref-ai/packages/agent/src/agent-loop.ts` end to
end and write, in your own words, (a) where the loop exits, (b) how truncation is detected,
(c) why some tool calls run in parallel and others don't. If you can't answer all three, read it
again — you're about to reimplement it.

**The trap at this level:** treating the loop as glue code. It is the product's core algorithm.
Everything above V0 assumes it is correct.

---

## V1 — Persistence & Streaming

_Version:_ [V1_WEB_APP.md](./versions/V1_WEB_APP.md)

| Concept                       | Why V1 forces it                                                       | You know it when…                                                              |
| ----------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Event-sourced history**     | The transcript _is_ the state. Persist every turn or you cannot resume | You can rebuild a session's exact context from DB rows alone                   |
| **SSE vs WebSockets**         | You must choose, with a reason                                         | You can say why SSE fits server→client streaming and when WS becomes necessary |
| **Long-lived HTTP**           | A 5-minute request breaks every assumption in a normal API             | You know why the run must outlive the connection                               |
| **Sequence numbers & resume** | "Give me everything after event 412"                                   | You can reconnect mid-run and lose nothing                                     |
| **Prisma migrations**         | The schema will change many times                                      | You can migrate without dropping data                                          |
| **Backpressure**              | The LLM emits faster than the browser renders                          | You know what happens when a client stops reading an SSE stream                |

**Deliberate exercise:** refresh the browser mid-run. If the transcript survives and the run
continues, you understand this level. If it doesn't, you've built state in a process, not a system.

**The trap at this level:** coupling the run to the HTTP request. It's the default shape of an
Express handler and it's wrong here — a request is a _listener_ on a job, not the job itself.

---

## V2 — Isolation, Trust, and Git

_Version:_ [V2_ISOLATION_AND_CONTROL.md](./versions/V2_ISOLATION_AND_CONTROL.md)

| Concept                                     | Why V2 forces it                                          | You know it when…                                                          |
| ------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Git internals: worktrees, refs, objects** | One session = one worktree = one branch                   | You can explain why a worktree shares `.git` but not the working directory |
| **Three-way merge & conflicts**             | Two agents will touch the same file                       | You can reason about a conflict without reaching for a GUI                 |
| **Suspendable workflows**                   | An approval parks the loop for minutes or hours           | Your pending state survives a process restart                              |
| **Capability-based permissions**            | Which tools need consent, and who grants it               | You can articulate why `bash` is categorically different from `read_file`  |
| **Structured compiler output**              | `tsc` output must become clickable errors, not a log blob | You parse to `{file, line, message}` rather than showing raw text          |

**Deliberate exercise:** run `git worktree add`, make a commit in it, then `git log` from the main
directory. Explain exactly what is shared and what isn't. That mental model is the whole slice.

**The trap at this level:** implementing approvals as an in-memory `Promise`. It works on your
laptop and dies in production, because the answer arrives at a different process than the question.

---

## V3 — Distributed Systems & Isolation ◄ the wall

_Version:_ [V3_CLOUD_SANDBOX.md](./versions/V3_CLOUD_SANDBOX.md)

| Concept                                | Why V3 forces it                                            | You know it when…                                                  |
| -------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| **Container / microVM isolation**      | LLM-authored `bash` is arbitrary code execution             | You can name what a container does _not_ isolate by default        |
| **Job queues, at-least-once delivery** | Work must outlive the request and survive worker death      | You know why "exactly once" isn't on offer, and what to do instead |
| **Idempotency**                        | At-least-once means your handler _will_ run twice           | You can make a write safe to repeat, on purpose                    |
| **Distributed state machines**         | queued→provisioning→running→… across processes              | Every transition is a persisted row, not a variable                |
| **Leases & heartbeats**                | How do you know a worker died?                              | You can detect and requeue a dead worker's job                     |
| **Multi-tenancy**                      | User B must not reach user A's anything                     | You enforce ownership structurally, not with a check per route     |
| **Pub/sub fan-out**                    | Events cross a process boundary before reaching the browser | You can explain hot path vs durable path                           |
| **Cost modelling**                     | Sandbox-minutes and tokens are real money                   | You can price a single build                                       |

**Deliberate exercise:** kill a worker mid-run, on purpose, repeatedly. Then kill Redis. Then kill
the sandbox. Each one should degrade, not corrupt. Chaos is not a nice-to-have here — it's the
only way to find out whether your state machine is real.

**The trap at this level:** assuming the happy path. In V0–V2 a crash means "try again". In V3 a
crash means "half the work happened, somewhere, and something else must now reconcile it".

**Also learn here:** how to read a cloud bill. The first month of leaving sandboxes running will
teach it either way — better on purpose.

---

## V4 — Planning Systems

_Version:_ [V4_APP_BUILDER.md](./versions/V4_APP_BUILDER.md)

| Concept                                     | Why V4 forces it                                          | You know it when…                                                       |
| ------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Planner/executor separation**             | The plan must be inspectable before code exists           | You can point at the exact boundary in your code                        |
| **IR (intermediate representation) design** | The Blueprint is a compiler IR by another name            | You can add a consumer without changing the producer                    |
| **DAG scheduling & topological sort**       | Tasks have dependencies; some run in parallel             | You can compute the parallelisable levels and resume from a partial run |
| **Structured LLM output**                   | "Return JSON" in prose is not a contract                  | You use tool-calling/structured output and validate with Zod            |
| **Prompt scoping & context budgets**        | Whole-repo context per task is slow, expensive, and worse | You can state each task's context budget in tokens                      |
| **Determinism boundaries**                  | Which steps are code, which are model calls               | You can label every pipeline step DET or LLM, and defend each           |

**Deliberate exercise:** take the same prompt three times. Diff the three blueprints. Anything
that varies and _shouldn't_ is a step that belongs on the DET side of the line. That diff is the
most useful signal in the whole version.

**The trap at this level:** believing a bigger prompt can replace a planner. It cannot — not
because the model is weak, but because a prompt produces no _artifact_. No artifact means nothing
to inspect, cache, diff, resume, or debug.

---

## V5 — Browser Automation

_Version:_ [V5_BROWSER_AGENT.md](./versions/V5_BROWSER_AGENT.md)

| Concept                             | Why V5 forces it                             | You know it when…                                                                                       |
| ----------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Accessibility tree / ARIA roles** | It is how the agent sees a page              | You can explain why `getByRole("button", {name:"Login"})` survives a redesign and a coordinate does not |
| **Auto-waiting vs sleeping**        | A `sleep(2000)` test is a coin flip          | You never write a bare timer in a test again                                                            |
| **Deterministic tests**             | A flaky suite makes V6's healer chase ghosts | You can run the suite twice and get identical results                                                   |
| **Visual regression**               | Layout bugs are invisible to a compiler      | You know why you diff against the _previous run_, not a "correct" baseline                              |
| **Headless browsers in containers** | Chromium in a sandbox is not free            | You can state the cold-start cost it added                                                              |

**Deliberate exercise:** take a page the agent built, print its accessibility snapshot, and read it
aloud. If you cannot tell what the page does from roles and names alone, neither can the agent —
and neither can a screen-reader user. That is the same defect.

**The trap at this level:** reaching for a vision model first. It feels powerful and is slow,
expensive, and non-deterministic. Rule-based checks — overflow, negative coordinates, zero-height
containers — catch most real breakage for almost nothing.

---

## V6 — Autonomy and Operations

_Version:_ [V6_AUTONOMY_AND_DEPLOY.md](./versions/V6_AUTONOMY_AND_DEPLOY.md)

| Concept                               | Why V5 forces it                                        | You know it when…                                          |
| ------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| **Error taxonomy & diagnostics**      | You cannot fix what you haven't classified              | Most errors are classified by regex, not by an LLM call    |
| **Bounded retry / circuit breakers**  | Self-healing without a budget is an infinite spend loop | You can state your budget and your loop-detection rule     |
| **Deployment pipelines & migrations** | Preview ≠ production                                    | You can deploy, smoke-test, and roll back                  |
| **Secret management**                 | Credentials must never enter a model prompt or a log    | You can trace where every secret lives and who can read it |
| **RAG / retrieval**                   | Memory only helps if the right thing is retrieved       | You measure retrieval quality instead of assuming it       |
| **Evaluation**                        | "It feels better" is not evidence                       | You have a number: heal rate per error class               |

**Deliberate exercise:** build a fixture set of 20 planted errors across classes. Run the healer
over them after every change. That number moving is the only proof the version works.

**The trap at this level:** shipping features you cannot measure. Self-healing and memory both
_feel_ impressive and both silently do nothing when misbuilt.

---

## Cross-cutting, all versions

These never belong to one version — they compound.

- **Reading source over reading docs.** `ref-ai/packages` is a working, production-quality agent. Read it — the patterns are extracted in [CODE_QUALITY.md](./CODE_QUALITY.md).
- **Trade-off articulation.** For every decision, write down what you gave up. That's what
  [DECISIONS.md](./DECISIONS.md) is for, and it's the single highest-leverage habit here.
- **Failure-mode-first design.** Ask _"what happens when this dies halfway?"_ before writing the
  happy path. From V3 onward this stops being optional.
- **Never optimise before feeling the limitation.** (Already applied once here: Nx → Turborepo,
  [DECISIONS.md D3](./DECISIONS.md).) No queue until one process is visibly the bottleneck. No
  warm pool until cold starts visibly hurt. No knowledge graph until flat JSON actually failed.
- **Delete aggressively.** `apps/opencode` and `apps/agent-engine` are both dead weight now.
  Carrying dead code costs more than rewriting it.

---

## Habits to build (from [LEARNING.md](./LEARNING.md))

1. **Think in trade-offs and failure modes before writing code.** Every table in the version docs
   has a "Traps" section — read it _before_ the slice, not after the bug.
2. **Write the acceptance test first.** It is the definition of done and the antidote to scope creep.
3. **One demo per version.** If a chunk of work doesn't change what you can show someone, it
   belongs inside another version.

---

## What to read, per level

| Level | Read                                                                                                                                                                                                                                                                                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V0    | `ref-ai/packages/agent/src/agent-loop.ts` · your provider's tool-use docs (the real API reference, not a blog post)                                                                                                                                                                           |
| V1    | The SSE spec (it's short) · Prisma migrations guide                                                                                                                                                                                                                                           |
| V2    | `man git-worktree` · Pro Git ch. 7 (tools) and ch. 10 (internals)                                                                                                                                                                                                                             |
| V3    | **E2B docs** (the provider — [D25](./DECISIONS.md#decision-25-e2b-is-the-sandbox-provider--active-target-v3-closes-o1)) · BullMQ docs · anything credible on idempotency and at-least-once delivery. _Firecracker's docs are worth reading for the mental model, but you are not building it_ |
| V4    | Compiler front-end architecture (source → IR → codegen — the analogy is exact) · your provider's structured-output docs                                                                                                                                                                       |
| V5    | Deployment provider APIs · RAG evaluation writeups · SRE-style error-budget thinking                                                                                                                                                                                                          |

---

# Part 2 — The log

## Concepts Mastered

_(Move items here from "Currently Learning" once both conditions above are met. Date them.)_

- [x] **The agentic loop** (2026-08-16) — `while`, not `if`; 6 distinct exits, sequential writes / parallel reads, length-stop detection (`packages/agent-core`).
- [x] **Provider abstraction & cost telemetry** (2026-08-16, 2026-08-22) — streaming fetch provider, async iterables, live usage pricing and atomic session cost rollup (`packages/agent-core/src/providers/`).
- [x] **Event-sourced history & resume** (2026-08-16) — Postgres `Message` schema with monotonic `seq`, SSE stream replay on browser refresh (`apps/api/src/stream/sse.ts`).
- [x] **Design tokens as a constraint system** (2026-08-22) — byte-identical CSS token scale emitted to both templates, 9 vendored primitives, bracket-value rule (`packages/ui-system`).
- [x] **Durable stop reasons & reactive pause/resume UI** (2026-09-15) — stop reasons persisted on `Message.data: { stopReason }` and SSE status frames, color-coded Pause cards in web UI, 1-click continuation button (closes O7).
- [x] **Dynamic capability registry for prompt enhancement** (2026-09-15) — self-describing tools via `capabilityHint` and `describeTools()`, runtime prompt composition querying `@repo/tools` and `@repo/ui-system` (D60).

---

## Currently Learning

### For V0 — [the loop](./LEARNING.md#v0--the-loop)

- [ ] **Function calling / tool use** — the exact wire format of a tool call and why `toolCallId` matters
- [ ] **The agentic loop** — `while`, not `if`; where it exits
- [ ] **Streaming** — SSE and async iterables, re-emitting without buffering
- [ ] **Provider abstraction** — one internal `Message` type, adapters per provider
- [ ] **Zod → JSON Schema** — one schema, two consumers, no drift
- [ ] **Context-window management** — truncate every tool result on the way in

### Ongoing

- [ ] Iterative system design
- [ ] Building deterministic boundaries for LLM agents
- [ ] **Two-way headless browser inspection (Playwright)** — extracting a11y trees, computed CSS palettes, and network payloads from external URLs; post-build autonomous runtime console error detection and UI interaction tests
- [ ] **Git worktrees per session (V2)** — isolated parallel agent branches sharing a single `.git` repository
- [ ] **Shared-cluster multi-tenancy & access control** — scoping databases per project (`db_proj_${id}`) via admin privileges in MongoDB and key prefixes (`~p:${id}:*`) with blocked dangerous commands (`-@dangerous`) via Redis 6+ ACLs (D61)
- [ ] **Delegated OAuth proxy architecture** — centralized proxy holding verified provider credentials, signing project-scoped JWTs with per-project secrets to eliminate developer setup friction (D61)
- [ ] **Usage metering & unified credit accounting** — asynchronous polling of storage volume (MB) and request counters with credit decrementing (D61)
- [x] **Single-Route Normalization & Client Redirects (TanStack Router)** — avoiding URL fragmentation and normalizing `/dashboard` to `/` (2026-09-15)
- [x] **Split-Surface Modal Authentication** — combining live visual product proof with developer credentials (2026-09-15) — asynchronous polling of storage volume (MB) and request counters with credit decrementing (D61)

---

### For V3 — added 2026-11-08 (built by the tool at your direction; you have not yet explained or shipped these yourself)

- [ ] **Fencing tokens** — why a lease is not enough; what "stale worker" means in code
- [ ] **Idempotency at the operation level** — keying a whole turn, not each write; the unique-ledger constraint
- [ ] **Chaos testing with preconditions** — a fault test must prove the fault happened (SIGSTOP vs `subprocess.kill`)
- [ ] **A boundary vs a check** — keeping secrets out of reach beats denying paths; a proxy inside the box is not a boundary against a `sudo` process
- [ ] **Application-level vs TCP-level reachability tests** — a completed handshake proves nothing behind a filtering proxy

### For V6 Slice 4 — added 2026-12-19 (explained in chat or built by the tool; you have not yet explained or shipped these yourself)

- [ ] **Metering from provider logs** — why we count visits from Vercel's log drain instead of our own server, and why a batch is deduplicated by hash (Vercel retries)
- [ ] **Hard cap vs overage** — pausing a site is predictable for the user and cheap for us; what we give up is revenue and up to ~10 minutes of free visits
- [ ] **DNS for custom domains** — TXT proves ownership, CNAME/A routes traffic; why the user, not us, must change their DNS
- [ ] **OAuth code flow done safely** — signed `state` tied to the browser, verified email before linking, and a one-time code instead of a token in the URL

### Repeated mistake — added 2026-12-19

- **Accepting a feature without reading what it does.** The Session 05 social buttons were marked shipped, and recorded as ✅ in `SKILLS.md`, while they signed everyone into one shared account. Same pattern as the vacuous tests in Session 08: something "passes" without being checked.

## Concepts Understood (from Sessions 01–02)

Understood in principle, not yet shipped:

- **Event-driven LLM loops (Pi-style)** — agent execution as a state machine that _yields events
  continuously_, instead of waiting for one block of generated text. _(Session 01)_
- **Function calling execution mechanics** — how an LLM's JSON output is intercepted, executed on
  the host, and fed back into the prompt context. _(Session 01)_
- **Sandboxing & state corruption** — why the two-directory model protects the pristine template.
  _Sharpened since:_ it protects the **template**, not the **machine** — real isolation needs a
  sandbox ([D2](./DECISIONS.md#decision-2-the-two-directory-sandbox-model--active-v1-superseded-at-v3), [D6](./DECISIONS.md#decision-6-cloud-sandboxes-over-local-execution--active-target-v3)). _(Session 01)_
- **Token truncation** — an LLM response stopping mid-tool-call because of token limits, and why
  you must not try to parse the partial JSON. _(Session 01)_
- **Parallel tool execution** — grouping calls into `Promise.all()` cuts latency but introduces
  race conditions when tools depend on each other. _Resolution adopted:_ parallel for read-only
  tools, sequential for writes. _(Session 02)_

---

## Concepts Added from the _Coding Agents + Cloud_ deck

- **`if` vs `while`** — the single most important bug in a naive agent: handling one tool call
  and stopping. Real agents chain many; the conversation ends only when the model returns no tool
  calls. ([ARCHITECTURE.md §3.3](./ARCHITECTURE.md#33--the-bug-in-that-code))
- **State belongs in the DB, not the client** — this one property is what later makes history,
  resume, multi-device, and handoff nearly free. ([§4.1](./ARCHITECTURE.md#41-topology))
- **SQLite's real properties** — serverless, zero-config, single-file, self-contained; genuinely
  correct for a local single-user agent, and genuinely wrong for a hosted multi-tenant one.
  _Learning that "the right answer" is scoped to a product shape, not universal._ ([§4.5](./ARCHITECTURE.md#45-which-db))
- **`git worktree` vs `git checkout -b`** — checkout switches **in place** (one directory, one
  branch); worktree creates a **second physical directory** sharing one `.git`. That difference is
  what makes parallel agents possible. ([§5.1](./ARCHITECTURE.md#51-git-worktrees))
- **Session ≈ worktree ≈ branch** — why `Session` is a first-class table, not just a chat thread.
- **Approvals as suspendable loop state** — the pending state must be a DB row, not an in-memory
  promise, because the answer may arrive at a different process than the question. ([§5.2](./ARCHITECTURE.md#52-approvals))
- **NAT traversal and the Bridge** — a local machine has no public address, so it must **dial out**
  and hold a persistent connection. The server never reaches in. ([§6.2](./ARCHITECTURE.md#62-do-we-need-another-service-yes--a-bridge))
- **ws vs HTTPS polling + SSE** — WebSockets are lower latency; polling over port 443 survives
  hostile proxies. A latency-vs-robustness trade-off, not a right answer. ([§6.3](./ARCHITECTURE.md#63-which-protocol))
- **Loopback OAuth for CLI sign-in** — local listener → browser → redirect with a code → exchange
  for a token; `state` prevents CSRF, the token never sits in a URL bar. ([§6.4](./ARCHITECTURE.md#64-auth--the-part-you-cannot-skip))
- **Why cloud sandboxes are non-optional** — LLM-authored `bash` is arbitrary remote code
  execution. Locally that runs as _you_, with your keys. ([§7](./ARCHITECTURE.md#7-layer-3--the-cloud-pivot))
- **Hot path vs durable path** — pub/sub for latency, Postgres for replay. Two channels, on
  purpose. ([§7.5](./ARCHITECTURE.md#75-streaming-through-the-layers))
- **Planner as compiler** — prompt → IR (Blueprint) → task DAG → codegen. A prompt produces no
  artifact; a planner produces one you can inspect, cache, diff, and resume. ([§8](./ARCHITECTURE.md#8-layer-4--the-app-builder--planner))

---

## Habits to Improve

1. **Think in trade-offs and failure modes before writing code.**
   Every version doc has a **Traps** table — read it before the slice, not after the bug.
2. **Write the acceptance test first.** It's the definition of done and the antidote to scope creep.
3. **Delete dead code promptly.** `apps/opencode` sat around after being superseded; the Python
   `apps/agent-engine` scaffold is the same story. Carrying dead code costs more than rewriting it.
4. **Keep the docs matching the disk.** The roadmap described a system that no longer existed —
   the audit at the top of [README.md](./README.md) is the correction. Re-check
   at the end of every version.

5. **Repeated: tests that pass without testing anything.** Happened twice on 2026-11-08 (a signal
   never delivered; a canary secret that did not exist), and a third time in a pre-existing
   "zombie" assertion. Rule: every fault or security test asserts its own precondition, and has a
   mutation run that proves it can fail.
6. **Repeated: reading `.env` values.** Blocked twice on 2026-11-08. Presence and length are enough.

---

## Session index

| Session                        | Date       | Focus                                                                            |
| ------------------------------ | ---------- | -------------------------------------------------------------------------------- |
| [01](./sessions/SESSION_01.md) | 2026-07-14 | Product roadmap, MVP architecture, scaffolding the (Python) engine               |
| [02](./sessions/SESSION_02.md) | 2026-07-22 | Analysing `ref-ai/packages`; the TS-vs-Python question raised                    |
| [03](./sessions/SESSION_03.md) | 2026-08-10 | _Coding Agents + Cloud_ deck → full architecture, V0–V5 ladder, decisions closed |
| [04](./sessions/SESSION_04.md) | 2026-09-15 | Durable stop reasons & SSE resume cards (O7), dynamic capability prompt enhancer (D60) |
| [05](./sessions/SESSION_05.md) | 2026-09-15 | Multimodal auth dialog, 4K template showcase, $10 credit grants & root routing (D62) |
| [06](./sessions/SESSION_06.md) | 2026-10-19 | Intake questions: model-generated multiple-choice options replace fixed yes/no (D72) |
| [07](./sessions/SESSION_07.md) | 2026-10-25 | Environment truth, test keys, agent questions (D74–D77) |
| [08](./sessions/SESSION_08.md) | 2026-11-08 | Audit, V3 probes, chaos and security suites; fixes for replay billing, fencing, shell secrets, package policy (D89–D92) |
| [09](./sessions/SESSION_09.md) | 2026-12-19 | Platform hosting with page-view caps, custom domains, Loveable2.0 rebrand, sign-in redesign with real OAuth (D96–D99) |
