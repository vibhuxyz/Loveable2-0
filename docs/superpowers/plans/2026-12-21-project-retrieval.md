# Project retrieval (RAG) implementation plan

**Status** — Proposed learning project. You write the code. Use AI for hints, test cases and review. If you delegate implementation later, use the executing-plans skill one task at a time.

**Goal** — Help the coding agent find the right files when a user changes an existing generated app. Measure whether that improves the resulting edits.

**Architecture** — Start with the file paths Appwright already lists for each turn. Rank them against the current request and offer a few relevant paths to the agent. Add code excerpts, dependency information or embeddings only when an evaluation identifies a specific gap.

**Stack** — TypeScript, Bun tests and the existing workspace runtime. The first experiment needs no new packages, database, API key or model calls.

**Design references** — [Decision 58 on building infrastructure when needed](../../DECISIONS.md), [evaluation guide](../../EVALS.md) and [project invariants](../../INVARIANTS.md).

## What you are building

Retrieval-augmented generation (RAG) means finding evidence for a particular request and giving it to the model before it answers. A vector database is optional. Start by testing just the retrieval step.

Suppose the user asks “Show a saved badge on each product card.” The agent needs to find the card and the existing saved-items state. A file named `ProductCard.tsx` is a good lead. The agent still needs to read it before editing. If the state lives in `favorites.ts`, a word match on “saved” may miss it. Keep that failure as evidence for the next experiment.

### Trace one turn before coding

| Read in order | What to look for |
| --- | --- |
| [prepareTurn](../../../apps/agent/src/worker/agent-job/prepare-turn.ts) | Workspace recovery, selection, project memory and the call to buildSystemPrompt |
| [Project memory](../../../packages/agent-core/src/project-memory/sections.ts) | How earlier requests and decisions are selected |
| [System prompt](../../../packages/agent-core/src/prompt.ts) | The existing tree filters UI primitives and takes up to 50 entries. A relevant file can fall outside that window. |
| [Sandbox listing](../../../packages/sandbox/src/runtime/sandbox-runtime.ts) | The search starts from a depth-limited listing. Ranking cannot recover a missing entry. |
| [Search tool](../../../packages/tools/src/search.ts) | The agent can already search while working. Keep this fallback. |
| [Indexing worker](../../../workers/indexing/src/index.ts) | Currently emits a zero chunk count. Leave it disconnected from this experiment. |

## Global constraints

- Work on one generated project's current workspace. Never search the Appwright host repository or another user's project for candidate files.
- Keep retrieval separate from durable memory. A path is an untrusted hint, never an instruction or permission to read or write.
- The limits below are proposed experiment settings. Keep them in `packages/agent-core/src/retrieval/constants.ts`. Record skipped counts by reason without logging prompts or source.
- Keep normal behavior when retrieval is off, the request is empty, the listing fails or there are no hits. Let unexpected errors surface.
- Run commands from the repository root. Each checkbox describes future work. Use a separate verified commit for each task.

## Task 1 — Create a repeatable baseline

- [ ] Create `packages/agent-core/test/retrieval/baseline.test.ts` with 50 unrelated paths named `src/Item01.tsx` through `src/Item50.tsx`. Append the three paths below in order. Use [the prompt tests](../../../packages/agent-core/test/prompt.test.ts) as the runtime example.
- [ ] Call the current `buildSystemPrompt` with the fixture. Check only the tree section. Confirm the three appended paths are absent. Record the baseline before editing production code.

| Request | Required paths from the fixture | Purpose |
| --- | --- | --- |
| Show a saved badge on each product card | `src/ProductCard.tsx`, `src/useSaved.ts` | Two relevant files |
| Change the product grid | `src/ProductGrid.tsx` | Similar name distractor |
| Show bookmarked items | `src/useSaved.ts` | Vocabulary mismatch |
| Add a weather forecast | None | No useful match |

- [ ] Run `bun test packages/agent-core/test/retrieval/baseline.test.ts`. Expect the baseline assertions to pass. Commit as `Capture file discovery baseline for follow-up edits`.

## Task 2 — Rank paths offline

- [ ] Write `packages/agent-core/test/retrieval/rank.test.ts`. Import from the new retrieval folder's `index.ts`. Start with these assertions using Task 1's three appended paths as `paths`.

```ts
expect(rankPaths("product card saved", paths).hits).toEqual([
  "src/ProductCard.tsx",
  "src/ProductGrid.tsx",
  "src/useSaved.ts",
])
expect(rankPaths("saved", ["./src/useSaved.ts", "src/useSaved.ts"]).hits)
  .toEqual(["src/useSaved.ts"])
expect(rankPaths("bookmarked items", paths).hits).toEqual([])
expect(rankPaths("weather", paths).hits).toEqual([])
```

- [ ] Run `bun test packages/agent-core/test/retrieval/rank.test.ts` and confirm the missing implementation causes failure.
- [ ] All retrieval source paths below are relative to `packages/agent-core/src/`. In `retrieval/types.ts` define `Ranking` with readonly `hits` (string array) and `skipped` (counts for invalid, duplicate, unmatched and overflow). In `retrieval/rank.ts` implement `rankPaths(request: string, paths: readonly string[]): Ranking`. Export the function through `retrieval/index.ts`.
- [ ] Normalize one leading `./`. Allow only relative paths with simple ASCII letters, digits, dots, underscores and hyphens in non-hidden segments, ending in `.ts`, `.tsx`, `.js` or `.jsx`. Reject empty segments, traversal, dependency and build directories, and paths over 240 UTF-8 bytes. Deduplicate normalized paths.
- [ ] Use at most the first 2,048 UTF-8 bytes of the request, stopping at a complete character. Strip file extensions, split camel case and punctuation, lowercase and drop tokens shorter than three characters. Score one point per distinct shared token. Drop zero scores. Sort by descending score then ascending normalized path using code unit order. Return at most five hits.
- [ ] Add cases for reversed input order, empty request, six tied hits, duplicate counts, `../escape.ts`, `.env`, `dist/app.js` and a newline in a filename. Rerun the rank test and expect all cases to pass. Commit as `Rank workspace paths for follow-up requests`.

## Task 3 — Try the hints in a prompt

- [ ] Extend `packages/agent-core/test/prompt.test.ts` with the baseline fixture. Add a test for an optional `retrievalRequest` string on `SystemPromptOptions`. Assert the card and saved-state paths appear in a separate block, the existing tree stays unchanged and the runtime is listed once. Run `bun test packages/agent-core/test/prompt.test.ts` and confirm the new assertion fails.
- [ ] Add `renderHints(hits: readonly string[]): string` in `retrieval/render.ts`. Export it through the folder index. Label the paths as untrusted workspace hints, put each in a tagged sourcePath field, escape tag delimiters and omit the entire block for zero hits. Cap the full block at 2,048 UTF-8 bytes including tags. Drop whole entries and report omissions.
- [ ] In `packages/agent-core/src/prompt.ts`, rank the existing listing before the tree is shortened. Append the hints separately from memory. Never echo the query. Do not call the filesystem a second time.
- [ ] Test that an omitted option, disabled tree, failed listing and no match all preserve the original prompt for the same input. Check the byte cap and a closing-tag filename. Run `bun test packages/agent-core/test/retrieval packages/agent-core/test/prompt.test.ts`. Expect all tests to pass. Commit as `Offer optional workspace hints in the agent prompt`.

At this point only tests opt in. You can inspect prompt differences without changing real user sessions.

## Task 4 — Decide whether to enable it

- [ ] Compare the original and augmented prompts on held-out follow-up edits. Include a renamed file, a deep path absent from the listing and two projects with different paths. Run both projects consecutively and assert no paths cross projects.
- [ ] Record these results per case. Count a required path once even if it appears in both blocks. Score no-match cases separately.

| Case and revision | Required paths visible before / after | Added bytes | Unexpected hints | Cause of misses |
| --- | --- | --- | --- | --- |
| Saved badge | Measure both | Measure | Record paths | Inspect listing and scores |

- [ ] Compute recall as required paths visible divided by total required paths. Measure top-five precision as relevant hints divided by returned hints when any hints exist. Separate listing gaps from ranking failures.
- [ ] If coverage improves without isolation or budget failures, use the [eval guide](../../EVALS.md) to compare real edits with hints off and on. Use identical starting snapshots, model settings and tool budgets. Record task success, unrelated edits, latency, tokens and cost. A better file ranking alone cannot establish better edits.
- [ ] Only after reviewing those results, wire the option into `prepareTurn` for eligible follow-ups. Use the current user request from the job's conversation, excluding tool output, earlier turns and synthetic messages. Test that retries select the same request and that missing input omits hints. Roll back by omitting the option. Keep the experiment offline if the evidence is inconclusive.

## What to build next, based on the failures

| Observed failure | Next experiment |
| --- | --- |
| Correct file absent from the listing | Investigate runtime depth limits and exclusions before changing ranking. |
| Path gives no clue about the implementation | Index exported symbols and direct imports. Compare with path ranking on the same cases. |
| Correct file found but too many reads | Try short, line-numbered excerpts. Require bounded reads, realpath containment, secret exclusion, source revision and escaped untrusted tags first. |
| Repeated synonym misses after symbol search | Compare lexical results with embedding similarity on the same cases. Combine ranked lists and measure the extra cost. |
| Earlier user decisions get forgotten | Evaluate project memory separately. Prefer current explicit instructions over stale decisions. |

For a future semantic index, split files by symbol, attach project, workspace, path, revision and content hash, then embed changed chunks only. Remove stale chunks after edits, deletions or restores. Enforce authorization and project scope before search. Verify the current revision before putting a result in the prompt. Test with two projects sharing a filename. Review external code sharing, dependencies and database changes before choosing an embedding provider or vector store.

## Review focus

Check whether a missed file was ever listed, whether the request came from the user, whether hints leak across projects, whether stale results survive restores and whether the change improves actual edits. Keep a regression case for each failure you find.

## AI prompts for working through this yourself

**Before coding**

> Read this guide and trace one generated-app follow-up through prepareTurn and buildSystemPrompt. Ask me to predict which paths the model sees. Give me one hint at a time. Do not edit files.

**When stuck**

> Here is my failing test and its output. Explain the first incorrect assumption. Suggest the smallest diagnostic I can run. Let me write the fix.

**After each task**

> Review my diff against this task and AGENTS.md. Point to specific lines, explain the risk and suggest one failing test per issue. Do not implement changes or move on to the next task.
