# V4.6 — Prebuilt Modules

> **Goal:** a change like "centre the hero" or "charge in USD" is one validated value in one settings file, with no model-written code.
>
> **Status:** 🟡 phases 0-7 built; phase 7 is behind `APPWRITE_MODULE_BUILD=1` and has not been run through the full orchestrator · **Depends on:** [V4](./V4_APP_BUILDER.md) · **Decision:** [D93](../DECISIONS.md)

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
- `bash` is fenced too (`packages/tools/src/module-project/locked-files/`): locked files are snapshotted before and after each
  non-read-only command and any change is reverted and reported ([D93](../DECISIONS.md)). Tests: `bash-locked-files.test.ts` (9).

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
## Phase 2: auth and RBAC (built 2026-11-13)

- `library/auth` (Mongoose `User`, `Session`, `PasswordReset`, `RateLimit`; bcryptjs cost 12; opaque session tokens stored as
  SHA-256 hashes; HttpOnly, SameSite=Lax, Secure in production cookies; same-origin check on every state-changing route;
  Mongo-backed rate limits on sign-in, sign-up and reset; a reset link works once and ends all sessions; one error shape
  with a request id; forms and pages as sections). Settings: methods (`email` only; Google and GitHub through the D61
  gateway are not built), password reset on or off, session days, password minimum, default role, redirect after sign-in.
- `library/rbac`: `can`, `assertCan`, `listScope`, `requireRole`, a 403 page and a `canAccess` hook. Settings: roles and a
  permissions map.
- **Evidence (real Next build, real Mongo, 2026-11-13):** anonymous orders 401; sign-up 201 as `customer`; cross-origin
  sign-in 403; admin saw all three orders, Alice her two, Bob his one; a customer got 403 and an admin 200 on refund;
  reset link single-use (second use 400), old password 401, new password 200, old session ended. Adding a `manager`
  role changed exactly one file (`src/modules/rbac/config.ts`, via `update_config`) and the manager's refund went from
  403 to 200. In Chrome the sign-up form redirected to `/` and `/api/auth/me` returned the new user.
- The end-to-end run found a real bug the in-process tests missed (the rate limiter queried before connecting). It is fixed,
  has a regression test, and was shipped to the test app with `upgradeModules` (auth 1.0.0 to 1.0.1, RBAC current, the app's
  `extend.ts` hook untouched).
- Dev dependencies added to `@repo/modules`: `mongoose` ^9.11.3 and `bcryptjs` ^3.0.3 (tests only). Generated apps gain
  `bcryptjs` (already on the dependency allowlist; 140 KB on disk including docs, 41 KB of code, server-side only).
- Tests run with `bun test --isolate` because the suites share one mongoose singleton.

### Auth screens redesign (2026-11-13)

- Two layouts, chosen by the `appearance.layout` setting of the auth module: `centered` (gradient sky with rings, icon tile, inputs
  with leading icons and a show/hide password toggle, dark button) and `split` (brand headline panel beside an image panel
  holding the form). `brandName`, `headline`, `tagline`, `imageUrl` (https or a local path) and `imageAlt` are settings, so
  switching layout and copy is one `update_config` call on `src/modules/auth/config.ts`. Colours and fonts come from `theme.config.ts`.
- Verified in Chrome on the built app: both layouts, sign-up, sign-in and the local image. A remote image host never answered from
  this machine, so the image path was shown with a local file in `public/`.
- Not built: Google, Facebook and Apple buttons (OAuth is not implemented, and a button that does nothing is worse than none).
- `upgradeModules` now fills settings a new version adds (here `appearance`) from the shipped defaults, validates the result
  against the module schema, never changes values already set, and reports what it added. Auth is at 1.1.0.

## Phase 3: CRUD with access rules (built 2026-11-13)

- `library/crud` is a settings-driven runtime engine, not generated code: one resource entry (fields, access, owner field,
  list columns, search and filter fields, page size) gives a dynamic Mongoose model, Zod validation built from the field
  settings, `GET/POST /api/crud/[resource]`, `GET/PATCH/DELETE /api/crud/[resource]/[id]` and admin pages
  (`/admin/[resource]`, `/new`, `/[id]`). The older `@repo/admin-crud` generator is untouched and still serves projects
  without modules.
- Access uses the RBAC grammar per verb (roles, `owner`, `public`, `authenticated`) and RBAC's `decideAccess`, so the
  `canAccess` hook applies. Unknown roles in a resource fail at boot with a message naming the setting. A record hidden by an
  owner rule answers 404, a rule the user simply lacks answers 403. The owner is stamped from the session and cannot be sent.
- Lists use keyset pagination (`?limit=&cursor=`, max 100), case-insensitive search that treats regex characters literally,
  and equality filters only on `filterFields`. Hooks: `onRecordCreated`, `onRecordUpdated`, `onRecordDeleted`.
- UI is assembled from the shared shadcn primitives (Table, Card, Button, Input, Label, Select, Dialog, Badge, Skeleton);
  the auth screens were moved onto them too. The boolean field uses a native checkbox because there is no Checkbox primitive.
- **Evidence:** 14 access tests against real Mongo (every verb for anonymous, customer, owner, other customer and admin on an
  owner-scoped and a public-read resource; validation; paging covers every record once; search and filter; hooks; schema).
  In a real Next build, one `update_config` call on `src/modules/crud/config.ts` added a `products` resource. In Chrome the
  admin list showed the records with paging, a record was created through the form (Select, Input, Button) and appeared
  first, and the delete confirmation opened as a Dialog.
- Found while doing it: CRUD needs an RBAC function added in RBAC 1.1.0, and the app had 1.0.0. `installModule` now
  upgrades outdated, unmodified required modules first, and stops with a clear message if one is modified or ejected.
  Versions: rbac 1.1.0, crud 1.0.1.
- Not built: image fields, relations between resources, bulk actions, column sorting.

## Phase 4: payments (built 2026-11-13, test mode only)

- `library/payments` (requires auth and CRUD): the price is read on the server from the CRUD record's integer minor-unit field
  and multiplied by the quantity; the client sends only an item id and a quantity, and an amount, currency or unknown field is
  refused. Money is a whole number of minor units, at most 12 digits (the platform's limit), and a total that is not a safe
  integer is refused.
- Checkout requires an `Idempotency-Key`. The same key and body returns the same order and makes one provider order; the same
  key with another body is 409; a provider failure marks the order failed and the replay answers 502. Orders call the platform
  gateway (`/v1/integrations/razorpay/orders`) with the integration token, as the existing generated-app client does.
- An order's status is written in exactly one file (`services/transition-order.ts`), only from a webhook that passes the
  HMAC-SHA256 check (constant-time) or from the platform's verify call confirming a captured payment with the same amount and
  currency. A test scans the module and fails if any other file writes status. A later capture cannot revive a failed order.
- Fulfilment (`onPaymentSucceeded`) uses an atomic claim, so five simultaneous deliveries of one webhook fulfil once. If the hook
  throws, the claim is released and the next delivery retries it. `payments.read` in RBAC settings lets admins read others' orders.
- The order page polls the server and shows "Paid" only when the server's status is `paid`; a pure function maps every other
  state to something else, and is tested.
- **Evidence:** 22 tests against real Mongo and a mock of the platform gateway that validates every request and response with the
  platform's own contract schemas. In a real Next build: checkout for two units priced 4,900 each gave 9,800; a repeat returned the
  same order; a client-sent amount got 400; a forged and a wrong-secret webhook got 400; the genuine webhook marked the order paid;
  the same event and a new event for the same payment changed nothing; the hook ran once; the open order page changed from
  "Confirming your payment / Pending" to "Payment received / Paid" without a reload; changing `currency` to USD in
  `src/modules/payments/config.ts` changed exactly one file and the next checkout came back in USD.
- **Not proven:** a real Razorpay test-mode payment. The platform gateway was simulated (no keys, and running the platform API
  needs more infrastructure), and the `CheckoutButton` that opens Razorpay's `checkout.js` was typechecked but never opened in a
  browser. Subscriptions, refunds and multi-item carts are not built. CRUD is now 1.1.0 (a server-side read for prices).
- `installModule` over an older CRUD refreshed it first, exercised on the proof app.

## Phase 5: images (built 2026-11-13)

- `library/images` (requires auth and RBAC). Settings: provider (`cloudinary`), upload limits (`maxBytes` up to the platform's 10 MiB,
  allowed types), who may upload and delete (the RBAC entry grammar, so it is a permission, not code), and named slots
  (`hero`, `product`, `avatar` shipped), each with an aspect ratio, a list of widths, a `sizes` attribute and a format (AVIF or WebP).
- `POST /api/images/upload` checks, in order: same origin, the upload right, the body size while reading (a lying
  `Content-Length` does not help), the slot, the declared type, and the file's own signature (JPEG, PNG, WebP). Only then does it
  send the file to the platform's Cloudinary route with an Idempotency-Key derived from user, slot and content, so the same file
  stored twice is one record. The `onImageUploaded` hook runs after saving. Platform failures come back as `GATEWAY_*` errors.
- `AppImage` renders `srcset` with one Cloudinary transformation per width (format, quality, fill crop in the slot's ratio, and a
  focal point as gravity coordinates), `sizes`, intrinsic `width` and `height`, `decoding="async"`, lazy loading (eager and high
  priority with `priority`) and `object-position`. URLs on other hosts are left untouched with no `srcset`. The admin screen
  (`/admin/images`) is built from Card, Select, Input, Button, Badge, Skeleton and Dialog.
- The platform's gateway client moved into auth's public API (`callGateway`) so payments and images share it (auth 1.2.0,
  payments 1.0.1; the error codes are now `GATEWAY_*`).
- **Evidence:** 19 tests against real Mongo and the gateway mock; a guard test that no module's `ui/` folder imports server-only
  code. On a real Next server (Node): a 70-byte PNG got 201; a 6 MB PNG 413; a declared PDF 415; text posing as PNG 422; an unknown
  slot 400; a customer 403; anonymous 401; the same file twice left one record. In Chrome the product images measured 4:3
  (ratio 1.333); after one `update_config` call on `src/modules/images/config.ts` that changed exactly one file they measured 1:1
  (300 by 300, attributes 960 by 960).
- Found while doing it, all fixed with regression tests: the settings schema rejected the colon in `sizes` media conditions and a
  64 px avatar width; the gallery (a client component) imported a server-only module through `AppImage` and broke the build;
  an upgrade left a dropped file behind that no longer compiled. Upgrades now overwrite dropped files with an empty module
  (there is no delete in `Runtime`) and still report them.
- **Not built, needs the platform:** deleting the stored file. The platform has no Cloudinary delete route, so deleting an image
  removes its record only, and the dialog says so. **Not proven:** real Cloudinary delivery of the transformed URLs (the mock
  returns a URL that does not exist), and uploading through the browser file picker (the upload used `curl`).

## Phase 6: the remaining sections (built 2026-11-13; new sections wait for your reference images)

- **Existing patterns:** all 27 other patterns are now settings-driven without changing their code. Each has a content schema that
  matches its existing props exactly (`patterns/page/content/*.ts`, every list capped, strict objects), and every section shares
  one tested shell with three groups: `layout` (`spacing`, `width`), `style` (`tone`) and `animation` (`entrance`, optional `speed`
  that inherits the theme). The defaults do nothing, so a section looks as it did before. A page section is
  `{ type, settings: { content, layout, style, animation } }`. `hero.cinematic` keeps its own four groups from phase 1.
- **Tone** remaps the colour tokens (`--background`, `--foreground`, `--muted`, `--card`, `--border`) for everything inside the
  section, so patterns that paint their own backgrounds restyle themselves. A first version that only set a background produced black
  stripes around a light pattern; the screenshot showed it, and it was replaced before commit.
- Delivery sends every pattern to a module project and a generated, lazy registry (`emit:sections`, checked against the manifest by a
  test) loads only the ones a page uses.
- **Evidence:** 32 tests (a valid fixture for each of the 27 types, rejection of extra keys, empty and oversized text, list caps, the shell
  groups, the registry against the manifest, the tone variables). A real Next app with the hero plus seven other section types
  (promo bar, product grid, split story, stats band, FAQ, CTA band, footer) typechecked and built, all seven rendered in their shell, and
  one `update_config` call (stats band inverted, spacious, rising in; FAQ muted) changed one file: the stats band measured
  `rgb(10,10,10)` with white text and 160 px padding, the FAQ `rgb(244,244,245)` with 96 px, the untouched CTA band stayed transparent.
- **Design eval (`eval:design`, no model needed):** 8 of 8 pass, with the same baseline results as before this phase.
  Two cases (`fashion-storefront`, `campaign-commerce`) are 10 px taller than their 28 October baselines on every viewport. That is
  not from this work: it is identical with the original hero restored. Someone should re-record those two baselines.
- **Found by the eval and fixed:** the hero settings file imported a file the ordinary pattern delivery did not send, which would have
  broken every non-module project. A new test checks that every pattern's delivery contains every file it imports, and it fails
  without the fix.
- **Not done, waiting for you:** the new sections (dashboard shell, nav and footer variants, pricing table, modal, carousel, empty
  state) need reference images before I generate them. The auth forms from the plan were built in phase 2.
- Tone is not applied to `hero.cinematic`, which has its own style group.

## Phase 6, new sections from your reference images (built 2026-11-13)

Built from 25 reference screenshots you sent (8 dashboards, 5 headers, 12 for modals and carousels), using the shared shadcn primitives
(Button, Card, Input, Label, Select, Table, Tabs, Dialog, Badge). Each is a settings-driven section with a content schema, a manifest
entry, a catalog entry and a fixture, and none of them changes how the existing patterns or the planner's current choices behave.

- `nav.header`: five variants (delivery, location, fashion, stacked with a utility bar and category menus, dark). Category menus open on hover
  and keyboard focus; below `lg` the links move into a menu dialog.
- `carousel.slider`: hero slides with dots, hero with a thumbnail strip, circular focus with neighbours peeking, and a product rail with
  badges, prices, an out-of-stock overlay and a View all end card. Autoplay is optional, has a pause button and stops under reduced motion.
- `modal.dialog`: image upload with drop zone and gallery, pincode with saved addresses, product quick view (options, quantity, total
  formatted with `Intl`), split offer with plan cards. Built on `Dialog`.
- `dashboard.shell`: dark sidebar workspace, dark top-bar operations app, light sidebar analytics, holding typed blocks: stat tiles, table
  with avatars and status badges, record cards, filter chips, schedule timeline, bar and bubble charts, activity list, banner, prompt box.
  Dark variants reuse the section shell's token remapping, so every block restyles itself.
- **Evidence:** a real Next app with all four sections (5 headers, 4 carousels, 4 dialogs, 5 dashboards) typechecked and built; each was
  viewed in Chrome next to its reference, the dialogs were opened, and the carousel autoplay advanced. 185 ui-system tests pass,
  including schema fixtures for every section, rejection cases, a guard that every pattern's delivery contains the files it imports, and
  the planner's 48-character limit on catalog content fields (several of my entries broke it and were caught by the blueprint tests).
- **Differences from the references, honestly:** logos are a letter tile unless `logoSrc` is set; the schedule and dashboard charts are CSS
  shapes without hover detail; the analytics tiles have no sparklines; the hotspots on the car-interior carousel are not built; dark
  surfaces use the theme's foreground colour, so they are near-black where a reference is navy. The dashboards present settings
  content, not live data; binding them to CRUD records is not built.
- The composer's choice of dashboard for SaaS and wallet projects is unchanged on purpose (the new shell has no business bonus); which
  dashboard the planner should choose is a phase 7 decision.

## Phase 6, footers and the stories slider (built 2026-11-13)

Built from 8 footer screenshots you sent, on the shared Button and Input primitives.

- `footer.site`: five variants. `newsletter` (link columns, newsletter form with consent box, currency, social icons, payment chips, large
  wordmark), `columns` (dark, brand block with store badges, link columns, legal row), `service` (service strip, link columns, about text,
  social row), `showcase` (large heading with an image grid, then the legal row), `contact` (app promo band, brand, link columns, contact
  rows with icons). The newsletter form keeps its Subscribe button disabled until an email is typed.
- `carousel.slider` gains a `stories` variant: image beside a testimonial with author, star rating and review count, a thumbnail
  selector with a counter, and an optional trust strip below.
- **Evidence:** a real Next app with the stories slider and all five footers typechecked, built and was viewed in Chrome next to the
  references. 196 ui-system tests pass, including schema tests for every footer variant and the stories fields. check-patterns and
  emit:props are clean; blueprint (113) and tools (67) tests pass.
- **Differences from the references, honestly:** payment and social icons are text chips and simple glyphs, not brand logos; the currency selector is a label, not a
  working picker; the store badges are text, not the official artwork.

## Phase 6, category browser (built 2026-11-13)

Built from 6 category screenshots you sent, on Button, Badge and the shared `Media` component.

- `categories.browse`: six variants. `showcase` (centred heading, cut-out images, labels), `strip` (compact bordered row of round icons),
  `plates` (heading, subheading, grid of round plates with optional NEW or Pre order badges), `scroller` (heading with back and forward
  buttons over a scrolling row), `tiles` (large tinted tiles with big labels in a snap row), `grouped` (a heading per group over a grid of
  tinted tiles). Flat variants read `items`; `grouped` reads `groups`. With nothing to show the section says so instead of rendering blank.
- **Evidence:** a real Next app with all six variants typechecked, built and was viewed in Chrome next to the references; the scroller's
  forward button moved the row from 0 to 512 px. 206 ui-system tests pass (schema cases for each variant, the item, group and badge caps,
  the delivery-completeness and lint checks), blueprint 113 and planner 172 pass, emit:props and ui:check are clean. The design eval was
  not re-run for this change.
- **Differences from the references, honestly:** the proof page used gradient placeholder images, so cut-out variants show rectangles
  until real transparent product images are supplied; tile and plate colours come from theme tokens (muted), not the reference's pale blue
  or cream; the strip has no icon artwork of its own.

## Phase 6, banner carousel, fitted wordmark and re-recorded baselines (built 2026-11-13)

- `carousel.slider` gains a `banners` variant from the top of your fifth category screenshot: rounded promo cards (headline, subtext, Shop
  now pill, an optional `sponsor` shown as a "Powered by" chip), three per row on desktop, with previous and next dots around a counter pill.
  Chrome check: two clicks on Next moved the row to card 3 and the counter read 3/5. Dragging the row by hand does not update the
  counter; only the dots and autoplay do.
- The footer wordmark now fits its container: a `ResizeObserver` sets the font size so the text spans the full width (measured 1215.8 px in a
  1216 px container), with padding for the negative tracking so the last letter is not clipped. Chrome check caught that clip and the third
  banner card overflowing the row before the fixes.
- Design eval: 8 of 8 pass. `fashion-storefront` and `campaign-commerce` were +10px taller at every width since the nav and shell work; I
  re-recorded those two and they now show 0.00%. `local-business` and `product-lab` showed 0.01-0.13% anti-aliasing noise, so I left their
  baselines alone.
- **Still not done:** brand artwork for the store badges, payment cards and social icons (they stay text and simple glyphs; send the SVGs
  you are licensed to use); real transparent product images for the category cut-outs; phase 7 (needs a funded model key).

## Phase 6, pricing and empty state rebuilt on the primitives (built 2026-11-13)

`pricing.columns` and `state.empty` were first added with raw `<button>` and `<a>` markup and no visual check. This rebuilds them.

- Both now use `Button` (`asChild` for links), `Card` and, for the yearly/monthly switch, `Tabs`. Their prop types are `z.infer` of the content
  schema, so the schema is the only place the shape is written.
- Pricing amounts are still display strings from settings. They are not read from the payments module yet; connecting them is a payments
  decision, not done here.
- No reference images were supplied for these two. The look is mine, so send images if you want a different design.
- **Tests fixed:** `composition.test.ts` no longer expects `pricing.columns` to have no pattern code. The delivery-completeness check now
  resolves a folder import to its `index.ts` the way Next does, instead of treating a folder as a missing file.
- **Props summary:** the planner brief lists each pattern's exact prop types. With `z.infer` there is no hand-written `Props` interface, so
  `extract-props.ts` falls back to the TypeScript checker to expand the first parameter's type. `emit:props` output for both patterns is
  now the full expanded type.
- **Evidence:** a real Next app with both patterns typechecked and built; in Chrome the Monthly switch changed $220/yr to $22/mo, the
  columns stack at 390 px, and the empty state rendered with both actions. 217 ui-system tests pass.
- The empty-state catalog entry used width `"contained"`, which is not a valid width; it is now `"narrow"`.

## Phase 7: the planner switch (built 2026-11-13, behind `APPWRITE_MODULE_BUILD=1`, off by default)

Real builds can now use the modules. With the flag off, nothing changes: the existing generators and the model-written pages run as before.

- **Planner** (`packages/planner/src/compile/module-build/`, `compileTasks(blueprint, { isModuleBuild })`, `planBlueprint(..., { isModuleBuild })`):
  the scaffold task also owns the settings files (`src/page-configs/**`, `src/app.config.ts`, `src/theme.config.ts`); the auth, payment, admin and
  media tasks own the module folders and their route mounts instead of the old `src/auth/**`, `src/payments/**` and `src/admin/**`, and read
  `src/theme.config.ts` so they run after the scaffold; the home page task owns only `src/page-configs/home.page.ts`. Other pages are unchanged.
  `buildBlueprint` passes the flag. The plan stores these `owns`, so set the flag before planning; a plan made without it fails the write fence if
  it is run with the flag on.
- **Blueprint** (`packages/blueprint/src/module-build/`): in `createRunTaskGenerator`, a module task runs `runModuleTask` first.
  - `scaffold` delivers the page scaffold with a default hero built from the home page's purpose. No model.
  - `auth` installs auth and rbac; `admin` installs crud; `payment` installs payments; `media` installs images. Each install then runs a small
    agent loop with only `list_files`, `read_file` and `update_config`, told to set that module's settings from the blueprint's entities, pages and
    business text (the text is passed as untrusted data). `write_file`, `edit_file`, `bash` and `eject` are not given to it.
  - the home page task runs the same loop on `src/page-configs/home.page.ts`. Other page tasks, and every other task type, fall through to the old path.
  - A module task fails with a clear message if the scaffold has not run.
  - `package.json` is updated by the install (for example `bcryptjs`) but is not reported as a written path and is not owned by the module tasks:
    owning it made the plan's dependency graph cyclic (theme and schema read it). The install is Appwright's own code, not model output.
  - The scaffold's pattern, layout and page files are also not reported, for the same reason (they overlap the `components` and `app-shell` tasks).
- **Evidence (real model, DeepSeek, `deepseek-chat`, scratch workspace from the Next template):**
  - Phase 1's missing check: "centre the hero text and make the animation slower" made one `update_config` call and changed one file
    (`align: center`, `speed: slow`), about $0.002. "Neon green with a glowing red outline" is not a setting: the model tried `eject`, got a clear
    error for a wrong id, retried with `hero`, and edited the ejected hero.
  - The six module tasks for a ceramics shop (scaffold, auth, admin, payment, media, home page) all completed, about 11 cents and 1 minute in
    total, and every path they reported was inside the planner's `owns` for that task. The model wrote a `products` CRUD resource with
    admin-only writes, set the sign-in brand name and a six-section home page. The app typechecked after installing `bcryptjs`, `next build`
    produced all 25 routes, and `/` and `/sign-in` returned 200 and rendered in Chrome.
  - Tests: planner 176 and blueprint 119 pass, including a check that every path an auth task reports passes the planner's write fence.
- **Not proven:** the full orchestrator with its databases (a real task DAG, retries, the verify step); real sign-up, CRUD, payment or image
  requests against Mongo, Razorpay or Cloudinary from the built app; a build that mixes model-written pages with the module home page;
  later user edits through the editor and the chat. Hero and category images are placeholders, so the page looks plain. The default stays off
  until those are run.
- **Reuse registry:** the auth entry now says the auth and rbac modules are installed when the flag is on.
