# Button design

Use when: any UI task. A button is the product's voice; pick its style from the product, never default to the plain one everywhere.

## Pick a personality from the product
- Playful, learning, games, kids: variant="chunky" (3D bottom edge, uppercase, presses down) for the one main action; "chunky-outline" for providers and secondary choices. Short verbs: "Log in", "Start lesson".
- Fintech, marketplace, trust: size="xl" with a pill. variant="soft" for tonal choices and filter chips (the selected chip uses default), variant="muted" for tertiary links like "Create a new account". Label names the outcome: "Send money now".
- Luxury, AI, launch pages: variant="glass" for the hero action (glow, inner ring); variant="aurora" for a soft pill that carries a colour wash, usually "Download" or "Join the waitlist". One per screen.
- Agency, editorial, portfolio: OrbButton, a dark label with a separate round accent arrow that rotates on hover. Label is a phrase: "Start your journey".
- Developer tools, dark heroes: a pair. variant="contrast" ("Learn more") beside variant="muted" ("Watch the video"), both size="lg", rounded-xl.
- Warm consumer, food, wellness: variant="contrast" with rounded-2xl and size="xl" on a tinted background.

## Rules
- One primary per view. The second action is muted, soft or ghost, never a second primary.
- Primary label is a verb plus object, three words at most. Never "Submit", "Click here" or "OK".
- Every button has hover, active, focus-visible, disabled and loading (isLoading) states; chunky buttons shift down on press, orbs rotate.
- Icon buttons carry aria-label. Links that look like buttons use asChild with the Link.
- Use theme tokens only. Never a hex colour or a raw palette class; the variants already read primary, accent, foreground and card.
- Provider buttons: ProviderButton appearance="chunky" matches a chunky product; otherwise keep the plain one.

## Done when
- The primary action is recognisable in under a second and no two buttons on a screen share one style for different jobs.
- The style matches the product's personality, not the framework default.
