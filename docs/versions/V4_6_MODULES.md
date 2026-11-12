# V4.6 — Prebuilt Modules

> **Goal:** a change like "centre the hero" or "charge in USD" is one validated value in one settings file, with no model-written code.
>
> **Status:** 🟡 phase 1 built and proven by hand; LLM-driven run pending a funded model key · **Depends on:** [V4](./V4_APP_BUILDER.md) · **Decision:** [D93](../DECISIONS.md)

## Layers

| Layer       | Holds                                              | Who edits it                                   |
| ----------- | -------------------------------------------------- | ---------------------------------------------- |
| `core/`     | Tested code: components, routes, models, middleware | Nobody; the write-fence denies it ([D28](../DECISIONS.md), [D30](../DECISIONS.md)) |
| `config.ts` | One typed settings file per module                 | The agent, through `update_config` (Zod-checked) |
| `extend.ts` | Named hooks for app-specific logic                 | The agent, as normal code                      |

```
src/
  app.config.ts   theme.config.ts          (not built yet)
  page-configs/   home.page.ts              (settings, edited by update_config)
  modules/        auth | rbac | crud | payments | images  (each: core/ config.ts extend.ts)
  components/patterns/   prebuilt sections + page renderer (locked)
  app/            thin Next.js routes that render from config
```

## Phase 0 contract (`packages/modules`)

| Piece | Where | Rule |
| ----- | ----- | ---- |
| Manifest | `src/manifest/` | `ModuleManifestSchema`: id, semver, title, `requires` (no self, unique), `provides` (models, routes, components, envVars, tests), `hooks` (`on*` / `can*` names); every list capped. The settings schema is Zod code beside each module, not part of the JSON-safe manifest |
| Layout and write rule | `src/layout/` | `classifyAppPath` names the layer of a workspace path (case-insensitive; `..`, backslash, absolute and empty segments are `invalid`). `decideAgentWrite` allows: settings files (`config.ts`, `app.config.ts`, `theme.config.ts`, `pages/*.page.ts`) only through `update-config`; `extend.ts` and ordinary code only through `file-tool`; `core/` and `sections/` never, until that module or section is ejected |
| `update_config` | `src/update-config/` | Patch is merged deeply (objects merge, arrays and scalars replace, `null` is a value), then the whole result is checked with the module's Zod schema. Errors: `INVALID_FILE`, `PATCH_TOO_LARGE` (16 KiB), `PATCH_NOT_ALLOWED` (depth over 8, `__proto__`/`constructor`/`prototype` keys), `INVALID_CONFIG` (exact path and message per issue, 20 shown, rest counted) |

## Phase 1 (built)

- `hero.cinematic` has four settings groups (content, layout, style, animation) in
  `packages/ui-system/patterns/hero/cinematic-hero.settings.ts`. The same file is delivered into the app and
  imported by Appwright, so there is one schema. `CinematicHero` falls back to its old behaviour when no
  settings are passed, so existing generated apps and the pattern prompt are unchanged.
- `patterns/page/page-config.ts` and `render-page.tsx` are the page schema and renderer.
  `deliverPageScaffold` (`packages/blueprint`) writes them, the hero, `src/page-configs/home.page.ts` (only if
  absent, so re-delivery never resets edited settings) and a thin `src/app/page.tsx`.
- `update_config` is an agent tool (`packages/tools/src/update-config/`). `write_file` and `edit_file` now call
  `decideAgentWrite` in projects that contain the renderer. `update_config` writes are tracked against the task fence.

**Acceptance evidence (2026-11-13, template copy in a scratch directory):** delivered scaffold, `tsc` clean,
`next build` passes. Calling the real `update_config` tool with `layout.align = "center"` and
`animation.speed = "slow"` changed exactly one file (`src/page-configs/home.page.ts`, file hashes before and
after), `tsc` and `next build` passed again, and the served page went from bottom-left to centred (screenshots).
Image zoom finished about 0.84 s after hydration at `normal` and about 1.44 s at `slow` (ratio 1.7, scale 1.75).

**Phase 1 follow-up (same day):**
- `theme.config.ts` (mood, palette, fonts, radius, motion speed) and `app.config.ts` (`siteName`, `ejected`) are delivered
  with the scaffold, only if absent. Hero `style.radius` and `animation.speed` are optional and inherit the theme.
- Proof on a fresh app: hero buttons took `rounded-none` from the theme; one `update_config` call
  (`radius: "pill"`) changed exactly one file (`src/theme.config.ts`) and the built page then used `rounded-full`.
- `eject`: a write to `hero/cinematic-hero-parts.tsx` was denied; after `eject section hero` it was allowed
  and a write to `page/page-config.ts` was still denied.
- **Colours and fonts as settings (2026-11-13):** `ThemeStyle` is added to the app layout by the scaffold. On a fresh app the
  button was `rgb(37, 99, 235)` and headings Inter. One `update_config` call (`palette.primary = "#16a34a"`,
  `fonts.heading = "Playfair Display"`) changed exactly one file (`src/theme.config.ts`); after a rebuild the button was
  `rgb(22, 163, 74)`, headings used Playfair Display (loaded from Google Fonts) and the body stayed Inter.
- The hero file was split (`cinematic-hero.tsx` 73 lines, `-parts.tsx`, `.classes.ts`, `.settings.ts`).
- A sandbox-worded missing-file error (`File not found: <path>`, as the supervisor throws) is tested as "not a module project".

**Not proven:** the sentence "centre the hero and slow the animation" has not been run through a model. That needs a
funded key (Gemini and DeepSeek return HTTP 402), so the tool calls were made directly. Not built: concrete module `config.ts` schemas and `extend.ts` hooks (first ones with
phase 2), `installModule`, upgrades by checksum.