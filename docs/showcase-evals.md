# Website planner and agent evaluations

## Live OpenRouter attempt · 2026-12-21

**Blocked before inference.** After an initial residential planning test, Appwright retried all 12 prompts against each of the four configured models through its OpenRouter provider. DNS lookup for `openrouter.ai` failed with `ENOTFOUND` for all 48 retry requests. The model catalog was also unreachable, so model availability could not be verified.

| Configured model | Prompts attempted | Plans returned |
|---|---|---|
| `anthropic/claude-sonnet-5.5` | 12 | 0 |
| `anthropic/claude-haiku-5.5` | 12 | 0 |
| `deepseek/deepseek-v4-pro` | 12 | 0 |
| `deepseek/deepseek-v4-flash` | 12 | 0 |

**0 of 48 live trials could be scored.** The DNS failures are infrastructure errors. The offline baseline below passed again in a separate run.

## Offline baseline

**12 of 12 scenarios passed.** Each starts from the same one-page draft with a Hero and no database. A scripted provider calls a planning tool through Appwright’s agent loop. The planner resolves the prompt, selects sections and compiles the task graph. The entries below show its returned plans.

Each case checks the category, expected home component, guidance in all three planning prompts, intake questions, database scope, absence of payments and checkout, task compilation, section selection, single-page scope without unsolicited carousels or modals for cards and invitations, and delivery of the tool result through the loop.

Guidance checks look for expected terms. They cannot establish that a model will follow the instructions. This offline run did not generate websites, fetch photos, or score rendered visual quality.

The scenario IDs below also work with the opt-in site evaluation command via `--briefs`. Live generation requires a configured provider, Playwright and the database adapter. It is outside this report.

Print the offline baseline from the repository root with `bun packages/agent-evals/src/showcase/cli.ts`.

## Portfolio · Anaya

> Make a portfolio for Anaya, a product designer. Lead with selected projects, my role in each and a way to reach me.

**PASS** · 10/10 checks · agent completed · `designer-portfolio`

- **Audience** · Clients and hiring teams
- **Design** · Open with selected work at contrasting scales. Show role, process and outcome beside each supplied project. Never invent credits, clients or results.
- **Imagery** · Owner-supplied project covers and process details
- **Home layout** · hero.editorial → brand.intro → gallery.collage → portfolio.editorial → story.split-image → contact.split
- **Style** · medium · expressive · editorial · motion expressive
- **Home components** · Hero, SelectedProjects, ProjectRoles, ContactLinks, Carousel, Modal, EditorialHero, AboutPhoto, ImageCollage, Gallery, SplitStory
- **Intake candidates** · None
- **Build** · portfolio · database none · 11 tasks · /, /contact

## Restaurant · Neem Kitchen

> Build a restaurant website for Neem Kitchen in Jaipur. Feature our dinner menu, atmosphere and directions.

**PASS** · 10/10 checks · agent completed · `restaurant`

- **Audience** · Diners deciding where to eat
- **Design** · Introduce the dining experience with one dish, a legible menu and a visit panel. Only use supplied dishes, prices and opening hours.
- **Imagery** · Warm food details and table settings
- **Home layout** · hero.split-image → categories.scroller → gallery.row → location.panel
- **Style** · medium · neutral · editorial · motion none
- **Home components** · Hero, Menu, Atmosphere, VisitDetails, Carousel, Gallery, LocationPhoto
- **Intake candidates** · business-contacts
- **Build** · business-site · database none · 12 tasks · /, /contact, /menu

## Hotel · Cedar House

> Create a boutique hotel website for Cedar House. Show the rooms, amenities, surroundings and an enquiry link.

**PASS** · 10/10 checks · agent completed · `hotel`

- **Audience** · Travellers comparing stays
- **Design** · Move from a panoramic arrival to room comparisons and a stay enquiry. Never invent rates, amenities, star ratings or availability.
- **Imagery** · Architectural details and local scenery, real room photos only
- **Home layout** · hero.split-image → gallery.row → features.alternating → location.panel → contact.split
- **Style** · medium · neutral · editorial · motion none
- **Home components** · Hero, Rooms, Amenities, StayEnquiry, Carousel, Gallery, LocationPhoto
- **Intake candidates** · business-contacts
- **Build** · business-site · database none · 11 tasks · /, /contact

## Cafe · Bean Lane

> Make a warm website for our neighbourhood café Bean Lane, with a coffee menu, opening hours and a map.

**PASS** · 10/10 checks · agent completed · `cafe`

- **Audience** · Locals planning a visit
- **Design** · Use a sunny editorial opening, a compact menu board and a map when an address is available. Never invent hours or prices.
- **Imagery** · Daylight, coffee textures and neighbourhood details
- **Home layout** · hero.split-image → categories.scroller → location.panel
- **Style** · medium · neutral · editorial · motion none
- **Home components** · Hero, CafeMenu, OpeningHours, VisitDetails, Carousel, LocationPhoto
- **Intake candidates** · business-contacts
- **Build** · business-site · database none · 12 tasks · /, /contact, /menu

## Business card · Asha Prints

> Build a digital business card for Asha Prints. Introduce our business and let people message us on WhatsApp.

**PASS** · 10/10 checks · agent completed · `business-card`

- **Audience** · Prospective customers seeking an introduction
- **Design** · Use a mobile-first digital calling card with a short introduction and one verified contact action. Omit missing details.
- **Primary action** · Message on WhatsApp
- **Imagery** · Brand materials and understated textures
- **Home layout** · hero.split-image → contact.split
- **Style** · medium · technical · mixed · motion none
- **Home components** · Hero, BusinessIntro, ContactLinks
- **Intake candidates** · business-contacts
- **Build** · business-site · database none · 10 tasks · /

## Residential planning · rk home panners

> build full stack website for my business card that show and tell about business like our business rk home panners we male ghar ka nakasha and we do other stuff realted to home building 3d 2d napi eveyrthing

**PASS** · 10/10 checks · agent completed · `home-planning`

- **Audience** · Homeowners and plot owners comparing residential planning services
- **Services** · House floor plans, 2D drawings, 3D visualization, Site measurement
- **Imagery** · Residential architecture, floor plans and exterior details, using only stated location cues
- **Home layout** · hero.split-image → brand.intro → features.alternating → gallery.row → location.panel → contact.split → cta.band
- **Style** · medium · neutral · editorial · motion subtle
- **Home components** · Hero, Services, Carousel, AboutPhoto, Gallery, LocationPhoto
- **Intake candidates** · business-contacts, primary-action, work-showcase, site-language
- **Build** · business-site · database mongodb · 26 tasks · /, /contact, /admin/login, /admin, /admin/media, /admin/settings

## Creator card

> Make me an influencer business card for my food channel. Show my bio, a featured reel, socials and collaboration email.

**PASS** · 10/10 checks · agent completed · `influencer-card`

- **Audience** · Followers and potential collaborators
- **Design** · Use a compact portrait masthead, one playable highlight if supplied and thumb-friendly public links. Never invent followers, accounts or collaborations.
- **Imagery** · Owner-supplied portrait and reel covers only for identity
- **Home layout** · hero.editorial → gallery.collage → cta.band
- **Style** · medium · expressive · editorial · motion expressive
- **Home components** · Hero, CreatorBio, FeaturedContent, SocialLinks, EditorialHero, ImageCollage
- **Intake candidates** · None
- **Build** · other · database none · 10 tasks · /

## Creator media kit · Nia

> Build an influencer brand card for Nia. I need proof of work for brands, campaign links, results and a partnership contact.

**PASS** · 10/10 checks · agent completed · `brand-card`

- **Audience** · Brand teams evaluating a partnership
- **Design** · Lead with a featured collaboration. Pair each supplied campaign link with role, deliverable and verifiable results. Omit unsupported metrics, client logos and endorsements.
- **Imagery** · Supplied campaign stills with proof links, no stock endorsements
- **Home layout** · hero.editorial → gallery.collage → story.split-image → contact.split
- **Style** · medium · expressive · editorial · motion expressive
- **Home components** · Hero, CreatorBio, CampaignProof, PartnershipContact, EditorialHero, ImageCollage, SplitStory
- **Intake candidates** · None
- **Build** · other · database none · 10 tasks · /

## Travel journal · Dev

> Create my personal trip card. I am Dev, a sketch artist from Indore. Show who I am and my travels to Kochi and Hampi.

**PASS** · 10/10 checks · agent completed · `trip-card`

- **Audience** · Friends and readers exploring a personal journey
- **Design** · Pair a short introduction with an illustrated route and dated postcards where dates are supplied. Use only stated trips. Never expose live location or imply stock photos are personal memories.
- **Imagery** · Postcard scenery for stated destinations only
- **Home layout** · hero.editorial → story.split-image → gallery.collage
- **Style** · medium · expressive · editorial · motion expressive
- **Home components** · Hero, ProfileIntro, TravelTimeline, DestinationStories, EditorialHero, SplitStory, ImageCollage
- **Intake candidates** · None
- **Build** · other · database none · 10 tasks · /

## Personal card · Ira

> Build my personal showcase card. I'm Ira, a student who loves books and pottery. Show my interests and public links.

**PASS** · 10/10 checks · agent completed · `personal-card`

- **Audience** · People meeting the author
- **Design** · Use a concise introduction, interest-led vignettes and public links. Do not infer a home address or publish private contact details.
- **Imagery** · Abstract textures or an owner-supplied portrait
- **Home layout** · hero.editorial → story.split-image → cta.band
- **Style** · medium · expressive · editorial · motion expressive
- **Home components** · Hero, ProfileIntro, Interests, PublicLinks, EditorialHero, SplitStory
- **Intake candidates** · None
- **Build** · other · database none · 10 tasks · /

## Wedding invitation · Tara and Aman

> Design a beautiful wedding invitation card website for Tara and Aman, 12 December 2027. Use marigolds and delicate gold lettering.

**PASS** · 10/10 checks · agent completed · `wedding`

- **Audience** · Invited friends and family
- **Design** · Open like a printed invitation with paired names and a fine ornamental frame. Follow with a calm ceremony timeline. Use only provided dates, venue and RSVP details.
- **Imagery** · Botanical stationery details and paper grain
- **Home layout** · hero.editorial → story.split-image → features.bento
- **Style** · medium · expressive · editorial · motion expressive
- **Home components** · Hero, CoupleNames, CeremonyDetails, GuestInformation, EditorialHero, SplitStory, BentoGrid
- **Intake candidates** · None
- **Build** · other · database none · 10 tasks · /

## Birthday invitation · Sam

> Make a playful birthday invitation website for Sam's garden party. Use cut paper flowers and a cheerful invitation card.

**PASS** · 10/10 checks · agent completed · `birthday`

- **Audience** · Invited guests
- **Design** · Lead with a hand-lettered greeting, then a compact party ticket. Keep guest lists private. Never infer ages, addresses or dates.
- **Imagery** · Layered paper shapes and festive still life
- **Home layout** · hero.editorial → features.bento → cta.band
- **Style** · medium · expressive · editorial · motion expressive
- **Home components** · Hero, BirthdayGreeting, PartyDetails, GuestInformation, EditorialHero, BentoGrid
- **Intake candidates** · None
- **Build** · other · database none · 10 tasks · /
