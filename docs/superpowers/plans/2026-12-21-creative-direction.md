# Creative direction implementation plan

**Goal** — Give the coding agent a visual concept before it writes the first component.

**Design** — Generate a default direction in the existing content-planning call. A manually selected direction takes precedence. Extend the existing four theme options. A short creative brief describes the audience, visual idea, type hierarchy, opening, supporting rhythm, conversion, imagery, mobile layout and motion. The existing theme selector can present the concept through its name, tagline and summary. The selected theme travels with the approved blueprint. Map the brief onto actual planned sections and image slots, preserving page order, content, asset availability and interaction constraints.

**Stack** — TypeScript, Zod, Bun and the current planning and theme model calls. No additional service, dependency, migration or model call.

## Global constraints

Preserve older themes, task ownership and the existing verification retry path. Treat model text as untrusted data. Keep briefs bounded, accessible and compatible with reduced motion. Defer screenshot scoring changes, automated refinement and RAG.

## Tasks

- [x] Test the optional brief through theme parsing, selection and blueprint validation. Reject incomplete briefs without losing the underlying theme.
- [x] Extend the theme contract and planner prompt. Give each offline preset a distinct composition.
- [x] Test photo direction on hero and gallery slots. Preserve logos, alt text, aspect ratios and the prompt cap.
- [x] Send a compact brief on the first UI task. Apply opening, support and conversion treatments to the current page's planned sections.
- [x] Cover automatic design and single-pass builds as well as manual themes and multi-task builds.
- [x] Default to server-side photo selection and preserve explicit manual choices.
- [ ] Run an end-to-end build with a configured stock provider and database.

## Automatic photos

Once the plan is approved, reuse matching assets from the same project and session. The agent marks remaining automatic slots in the existing asset request. The API checks for pending work every two seconds, handles up to four requests concurrently and claims one slot at a time within a request. The browser leaves these requests to the server. Older requests retain their original picker or browser search behavior.

The stock search uses business keywords and a limited set of photography terms. The normal Unsplash and fallback paths still apply. The worker waits up to two minutes, then keeps completed images and skips unfinished slots so generation can proceed with placeholders. Explicit manual selection still opens the picker.

## Live acceptance

1. Request a premium watch site, approve the plan with defaults and close the browser. Confirm the API claims slots and the build continues without a photo question.
2. Reopen the project. Check the actual assets, source credits, crops, mobile hierarchy and reduced motion. Verify a failed lookup leaves a usable fallback.
3. Repeat with explicit photo selection and verify the picker waits for input. Compare the same plan with two selected themes.
4. Check that cancellation stops new claims and that late stock results cannot reopen a timed-out request.

## Review focus

Check legacy themes, malformed model output, closing tags, non-UI tasks, section order and image-free pages. Compare generated desktop and mobile sites separately before claiming better visual quality.
