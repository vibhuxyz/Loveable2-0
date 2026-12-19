# Session 09

**Date:** 2026-12-19 to 2026-12-20
**Goal of the Session:** Decide how to charge for hosted sites, then build it: platform hosting on our own Vercel team with per-site page-view caps and custom domains. Along the way the scope grew: a rebrand to Loveable2.0, a sign-in page redesign and real Google/GitHub sign-in.

## What We Built

Nothing was committed. Everything below is in the working tree, mixed with earlier uncommitted work.

- **Platform hosting ([D96](../DECISIONS.md)).** A project now has a `hostingMode`: `PLATFORM` (our Vercel team) or `BYO` (the user's own Vercel, the old [D41](../DECISIONS.md) path). New projects default to `PLATFORM`; projects already linked to a user's Vercel were migrated to `BYO`.
  - `apps/api/src/vercel/` – one Vercel client for both modes: credentials, deployments, env vars, pause and unpause, domains.
  - `apps/api/src/hosting/deploy/` – deploy and deployment status. `apps/api/src/routes/vercel.ts` went from 564 to 169 lines (OAuth only).
  - `apps/api/src/hosting/gate/` – the site gate: a plan allows a number of platform sites (FREE 1, PRO 10, MAX 50).
  - `apps/api/src/hosting/usage/` – metering. `POST /v1/hosting/usage-drain` receives Vercel log drain batches. The signature is checked, the batch is deduplicated by a SHA-256 of the body, and page loads are counted into `project_usage_daily`.
  - `apps/api/src/hosting/enforcement/` – every 10 minutes, sites over their monthly page-view cap are paused on Vercel (`PAUSED_QUOTA`) and unpaused at the next UTC month. Hard cap, no overage.
  - `apps/api/src/hosting/domains/` and `routes/hosting/domains.ts` – custom domains: add, list, refresh, remove, with DNS records the user must set.
  - `packages/contracts/src/hosting/` – plan limits (placeholder numbers), hosting and domain schemas.
  - Web: `features/deployments/hooks/useHosting.ts` and `useDomains.ts`; the Deploy button no longer asks for a Vercel connection when the project is on platform hosting.
  - Migrations: `add_project_hosting_mode`, `add_project_usage_daily`, `add_project_hosting_state`, `add_project_domains`, and `add_oauth_accounts` for sign-in.
- **Rebrand to Loveable2.0 ([D98](../DECISIONS.md)).** New logo mark, favicons, web manifest and OG image under `apps/web/public/brand/`. `BrandMark` and `BrandName` live in `apps/web/src/shared/components/brand/`. 74 user-visible strings in 42 files were renamed, including integration messages and the text the agent receives. Code identifiers, git author names and the npm User-Agent were left as they were.
- **Sign-in page redesign.** The old `AuthModal` and `AuthShowcaseCard` are deleted. In their place is a full-screen page (`AuthPage`): two scrolling columns of showcase screenshots on the left, a two-step form on the right (email, then password), with a link that switches between sign-in and create-account. Files are in `apps/web/src/features/auth/`.
- **Real Google and GitHub sign-in ([D99](../DECISIONS.md)).** `apps/api/src/oauth/` and `routes/oauth.ts`. The old social buttons were fake: every visitor was signed into one shared account (`google.dev@appwright.build`) with a hardcoded password. That code is gone. Account creation is now shared by both paths in `apps/api/src/accounts/`, so the $10 welcome credit is given once and in one place.
- **Outside this repo:** fixed the failing Vercel build of the `Shootloom` repo (13 unused-symbol errors in two dashboard pages). The fix is in a scratch clone and is **not pushed**; it is waiting for the user's approval.

**Checks that actually ran:**
- Typecheck passes for contracts, db, tools, verify, planner, modules, ui-system, agent, api and web.
- Hosting tests: 33 pass across 6 files. OAuth and credits tests: 17 pass. Several smaller suites touched by the rename also pass.
- The tenancy probe has 2 failures. Both are unmapped `/admin/*` routes from earlier uncommitted work, not from this session.
- In the browser on localhost: the sign-in layout, validation, both steps, the mode switch and a real sign-up all worked. The test user was then deleted.
- **Not run:** the full test suite, the build, lint outside the auth feature, a real deploy to Vercel, a real log drain, a real Google or GitHub sign-in.

## What I Implemented Myself

- **I wrote no code this session.** Claude Code wrote every file, at my direction, while I made the product decisions.
- **Decisions I made:**
  - host on our own Vercel team;
  - hard cap with no overage;
  - keep both hosting paths;
  - the name Loveable2.0, accepting the trademark risk next to "Lovable";
  - build real OAuth rather than hide the buttons;
  - email first, then password;
  - a platform subdomain on a domain I will supply;
  - a Web Score that combines Lighthouse with an AI review.
- **Reviewed:** the sign-in page visually, against useframe.in as the reference.

## New Concepts Learned

These were explained in chat before the build. Each has a card in [CRASH_COURSE.md](../CRASH_COURSE.md). None is mine to call shipped, because I wrote none of the code.

- **Metering from logs instead of from your own server:** charging per visit when Vercel serves the site, not us.
- **Domain verification by DNS:** why a TXT record proves you own a domain, and how CNAME and A records route it.
- **Hosting on your account vs theirs:** who pays, who can cap, who can be cut off.

## Engineering Decisions Made

- [D96](../DECISIONS.md) Platform hosting on our Vercel team, with BYO kept; page views metered from log drains; hard cap. Amends D41.
- [D97](../DECISIONS.md) Custom domains are attached through Vercel's project-domain API; we store their status, never TLS material.
- [D98](../DECISIONS.md) Product name Loveable2.0.
- [D99](../DECISIONS.md) First-party Google and GitHub sign-in, handed to the web app by a one-time code.

## Mistakes I Made

- **Fake social login went unnoticed since 2026-09-15.** The Session 05 "developer social logins" signed every visitor into one shared account. Nobody reviewed what the buttons did.
- **No session notes for 2026-11-09 to 2026-12-18.** D93 to D95 were recorded in `DECISIONS.md`, but no session note covers them. This is the same drift Session 08 recorded.
- **Scope grew mid-session.** The session started as a hosting design and ended with a rebrand, an auth rewrite and OAuth, all uncommitted on top of earlier uncommitted work. That makes clean, one-purpose commits hard.
- **Agent mistake caught by the build:** an unused `i` was removed from the wrong `.map` in the Shootloom fix; the build caught it and it was corrected.

## Homework Before Next Session

- Commit the earlier uncommitted work first, then this session's work in separate commits (hosting, rebrand, auth).
- Create the Google OAuth client and the GitHub OAuth app. The callbacks are `<PUBLIC_API_URL>/auth/oauth/{google,github}/callback`. Then set the four `*_OAUTH_CLIENT_*` variables.
- Set `VERCEL_PLATFORM_TOKEN`, `VERCEL_PLATFORM_TEAM_ID` and `VERCEL_DRAIN_SECRET`, create the log drain, and check Vercel's terms for reselling hosting.
- Replace the placeholder plan limits in `packages/contracts/src/hosting/limits.ts` with real numbers.
- Give the domain for platform subdomains.
- Approve or decline pushing the Shootloom build fix.
- Delete any `google.dev@…` and `github.dev@…` accounts the old fake buttons created in production.

## Next Session Plan

- A live deploy on platform hosting, then a real log-drain batch, so the page-view counter, the pause and the unpause are each seen once.
- Hosting dashboard UI: the usage meter and the domains card with its DNS table.
- Platform subdomains, once the domain is known.
- Versions list with Live and Restore (V6 Slice 4 rollback).
- Web Score.
- Terms and Privacy pages for the sign-in checkbox.
