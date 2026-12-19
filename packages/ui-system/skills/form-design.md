# Form design

Use when: the task builds sign-in, sign-up, contact, lead, application, onboarding or settings forms.

## Compose, never restyle
- Fields: TextField (label, hint, error, icon; type="password" gets Show/Hide), Textarea, ChoiceGroup for radio lists and checkbox grids. Do not rebuild them from Input + Label.
- Auth: AuthCard around your own <form>. variant="centered" is a quiet page (big heading, one field, solid button, OR divider, ProviderButtons, legal line). variant="framed" is a product card (providers row first, icon fields, remember me, forgot link, primary button with an arrow, create-account link).
- Lead, contact, application: SplitForm with a real photo in the media slot and MediaCaption for one headline, quote or two highlight chips. Never a bare gray card with three boxes.

## Make it feel designed
- One idea per screen: heading, one line of reassurance, fields, one primary button.
- Fields are 48px tall with rounded-xl corners. Pair first and last name, or city and postcode, on one row; everything else is full width.
- The primary button fills the column. Its label names the outcome: "Send message", "Create account", "Get matched".
- Group long forms with a legend and spacing, not borders. Radios for one choice, a two-column checkbox grid for several.
- Add a small footnote under the button: an email alternative, a legal line or a switch link.

## Behaviour
- Disable the button and set isLoading while the request runs. Reuse the same idempotency key on retry.
- Show the server's own message in the field's error prop or a toast; clear it when the user edits.
- Provider buttons only for providers the project integrated. No invented legal pages, testimonials or customer counts.

## Done when
- No field is missing a label, hint where the format is unclear, or an error state.
- Tab order follows the visual order and every control shows a focus ring.
- The form holds one column at 375px and the media slot drops below it.
