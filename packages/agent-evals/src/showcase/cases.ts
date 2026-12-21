export const SHOWCASES = [
  {
    id: "designer-portfolio", purpose: "portfolio", industry: "Portfolio", section: "SelectedProjects", safeguard: "credits",
    prompt: "Make a portfolio for Anaya, a product designer. Lead with selected projects, my role in each and a way to reach me.",
  },
  {
    id: "restaurant", purpose: "categories", industry: "Restaurant", section: "Menu", safeguard: "prices",
    prompt: "Build a restaurant website for Neem Kitchen in Jaipur. Feature our dinner menu, atmosphere and directions.",
  },
  {
    id: "hotel", purpose: "gallery", industry: "Hotel", section: "Rooms", safeguard: "availability",
    prompt: "Create a boutique hotel website for Cedar House. Show the rooms, amenities, surroundings and an enquiry link.",
  },
  {
    id: "cafe", purpose: "location", industry: "Cafe", section: "CafeMenu", safeguard: "hours",
    prompt: "Make a warm website for our neighbourhood café Bean Lane, with a coffee menu, opening hours and a map.",
  },
  {
    id: "business-card", purpose: "contact", industry: "Business card", section: "ContactLinks", safeguard: "contact",
    prompt: "Build a digital business card for Asha Prints. Introduce our business and let people message us on WhatsApp.",
  },
  {
    id: "home-planning", purpose: "features", industry: "Residential planning", section: "Services", safeguard: "stock photos",
    prompt: "build full stack website for my business card that show and tell about business like our business rk home panners we male ghar ka nakasha and we do other stuff realted to home building 3d 2d napi eveyrthing",
  },
  {
    id: "influencer-card", purpose: "gallery", industry: "Creator card", section: "SocialLinks", safeguard: "followers",
    prompt: "Make me an influencer business card for my food channel. Show my bio, a featured reel, socials and collaboration email.",
  },
  {
    id: "brand-card", purpose: "gallery", industry: "Creator media kit", section: "CampaignProof", safeguard: "metrics",
    prompt: "Build an influencer brand card for Nia. I need proof of work for brands, campaign links, results and a partnership contact.",
  },
  {
    id: "trip-card", purpose: "story", industry: "Travel journal", section: "TravelTimeline", safeguard: "live location",
    prompt: "Create my personal trip card. I am Dev, a sketch artist from Indore. Show who I am and my travels to Kochi and Hampi.",
  },
  {
    id: "personal-card", purpose: "story", industry: "Personal card", section: "Interests", safeguard: "address",
    prompt: "Build my personal showcase card. I'm Ira, a student who loves books and pottery. Show my interests and public links.",
  },
  {
    id: "wedding", purpose: "story", industry: "Wedding invitation", section: "CeremonyDetails", safeguard: "venue",
    prompt: "Design a beautiful wedding invitation card website for Tara and Aman, 12 December 2027. Use marigolds and delicate gold lettering.",
  },
  {
    id: "birthday", purpose: "features", industry: "Birthday invitation", section: "PartyDetails", safeguard: "guest",
    prompt: "Make a playful birthday invitation website for Sam's garden party. Use cut paper flowers and a cheerful invitation card.",
  },
] as const;

export type Showcase = typeof SHOWCASES[number];
