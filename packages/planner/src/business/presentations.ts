import type { BusinessProfile } from "@repo/contracts";

interface Presentation {
  readonly matches: RegExp;
  readonly industry: string;
  readonly audience: string;
  readonly imagery: string;
  readonly presentation: NonNullable<BusinessProfile["presentation"]>;
}

const PRESENTATIONS: readonly Presentation[] = [
  {
    matches: /\b(?:wedding (?:invitation|invite|card|website)|shaadi ka card|shadi ka card)\b/i,
    industry: "Wedding invitation", audience: "Invited friends and family", imagery: "Botanical stationery details and paper grain",
    presentation: {
      format: "event", sections: ["CoupleNames", "CeremonyDetails", "GuestInformation"],
      direction: "Open like a printed invitation with paired names and a fine ornamental frame. Follow with a calm ceremony timeline. Use only provided dates, venue and RSVP details.",
    },
  },
  {
    matches: /\bbirthday (?:party|invite|invitation|card|website|celebration)\b/i,
    industry: "Birthday invitation", audience: "Invited guests", imagery: "Layered paper shapes and festive still life",
    presentation: {
      format: "event", sections: ["BirthdayGreeting", "PartyDetails", "GuestInformation"],
      direction: "Lead with a hand-lettered greeting, then a compact party ticket. Keep guest lists private. Never infer ages, addresses or dates.",
    },
  },
  {
    matches: /\b(?:trip card|travel (?:journal|card|diary|showcase)|my travels|places i.ve visited)\b/i,
    industry: "Travel journal", audience: "Friends and readers exploring a personal journey", imagery: "Postcard scenery for stated destinations only",
    presentation: {
      format: "personal", sections: ["ProfileIntro", "TravelTimeline", "DestinationStories"],
      direction: "Pair a short introduction with an illustrated route and dated postcards where dates are supplied. Use only stated trips. Never expose live location or imply stock photos are personal memories.",
    },
  },
  {
    matches: /\b(?:media kit|brand card|(?:influencer|creator).{0,75}(?:proof of work|campaigns?|brand deals?))\b/i,
    industry: "Creator media kit", audience: "Brand teams evaluating a partnership", imagery: "Supplied campaign stills with proof links, no stock endorsements",
    presentation: {
      format: "personal", sections: ["CreatorBio", "CampaignProof", "PartnershipContact"],
      direction: "Lead with a featured collaboration. Pair each supplied campaign link with role, deliverable and verifiable results. Omit unsupported metrics, client logos and endorsements.",
    },
  },
  {
    matches: /\b(?:influencer|influenser|content creator|creator card|link in bio)\b/i,
    industry: "Creator card", audience: "Followers and potential collaborators", imagery: "Owner-supplied portrait and reel covers only for identity",
    presentation: {
      format: "personal", sections: ["CreatorBio", "FeaturedContent", "SocialLinks"],
      direction: "Use a compact portrait masthead, one playable highlight if supplied and thumb-friendly public links. Never invent followers, accounts or collaborations.",
    },
  },
  {
    matches: /\b(?:personal (?:showcase|profile|card|business card)|about me card|profile card)\b/i,
    industry: "Personal card", audience: "People meeting the author", imagery: "Abstract textures or an owner-supplied portrait",
    presentation: {
      format: "personal", sections: ["ProfileIntro", "Interests", "PublicLinks"],
      direction: "Use a concise introduction, interest-led vignettes and public links. Do not infer a home address or publish private contact details.",
    },
  },
  {
    matches: /\b(?:portfolio|selected work|case studies)\b/i,
    industry: "Portfolio", audience: "Clients and hiring teams", imagery: "Owner-supplied project covers and process details",
    presentation: {
      format: "portfolio", sections: ["SelectedProjects", "ProjectRoles", "ContactLinks"],
      direction: "Open with selected work at contrasting scales. Show role, process and outcome beside each supplied project. Never invent credits, clients or results.",
    },
  },
  {
    matches: /\b(?:hotels?|resorts?|homestays?)\b/i,
    industry: "Hotel", audience: "Travellers comparing stays", imagery: "Architectural details and local scenery, real room photos only",
    presentation: {
      format: "venue", sections: ["Rooms", "Amenities", "StayEnquiry"],
      direction: "Move from a panoramic arrival to room comparisons and a stay enquiry. Never invent rates, amenities, star ratings or availability.",
    },
  },
  {
    matches: /\b(?:restaurants?|bistros?|resutant)\b/i,
    industry: "Restaurant", audience: "Diners deciding where to eat", imagery: "Warm food details and table settings",
    presentation: {
      format: "venue", sections: ["Menu", "Atmosphere", "VisitDetails"],
      direction: "Introduce the dining experience with one dish, a legible menu and a visit panel. Only use supplied dishes, prices and opening hours.",
    },
  },
  {
    matches: /\bcaf[eé]s?(?!\p{L})|\bcoffee shop\b/iu,
    industry: "Cafe", audience: "Locals planning a visit", imagery: "Daylight, coffee textures and neighbourhood details",
    presentation: {
      format: "venue", sections: ["CafeMenu", "OpeningHours", "VisitDetails"],
      direction: "Use a sunny editorial opening, a compact menu board and a map when an address is available. Never invent hours or prices.",
    },
  },
  {
    matches: /\b(?:business|visiting|buiss)[ -]cards?\b/i,
    industry: "Business card", audience: "Prospective customers seeking an introduction", imagery: "Brand materials and understated textures",
    presentation: {
      format: "card", sections: ["BusinessIntro", "ContactLinks"],
      direction: "Use a mobile-first digital calling card with a short introduction and one verified contact action. Omit missing details.",
    },
  },
];

export function presentationFor(text: string) {
  return PRESENTATIONS.find((entry) => entry.matches.test(text));
}
