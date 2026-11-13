const image = { alt: "A photo", src: "/photo.jpg" };
const link = { label: "Learn more", href: "/learn" };
const product = { id: "p1", href: "/p/1", name: "Linen shirt", image, price: "$49" };
const stat = { value: 120, suffix: "+", label: "Clients" };

export const SECTION_FIXTURES: Record<string, Record<string, unknown>> = {
  "band.marquee": { words: ["Craft", "Care"], label: "Values" },
  "commerce.campaign-banner": { title: "Autumn", image, action: link, align: "end" },
  "commerce.featured-collection": { heading: "Featured", image, link, products: [product] },
  "commerce.mosaic": { tiles: [{ title: "Coats", href: "/coats", image }] },
  "commerce.product-grid": { heading: "All products", products: [product, { ...product, id: "p2" }] },
  "commerce.product-rail": { heading: "New in", products: [product], viewAll: link },
  "commerce.split-promo": { title: "Sale", action: link, image, imageSide: "left", tone: "accent" },
  "cta.band": { heading: "Ready?", action: link, secondary: link, hasAmbient: true },
  "faq.stack": { heading: "Questions", items: [{ question: "Returns?", answer: "Within 30 days." }] },
  "features.bento": { heading: "Why us", items: [{ title: "Fast", body: "Quick.", size: "large" }, { title: "Safe", body: "Secure.", size: "small", image }] },
  "footer.editorial": { brand: "Atelier", statement: "Made slowly.", columns: [{ title: "Shop", links: [link] }], legal: "© 2026" },
  "gallery.collage": { heading: "Moments", images: [{ image, caption: "One" }], isInteractive: true },
  "gallery.editorial": { items: [{ title: "Look 1", image }], layout: "staggered" },
  "hero.editorial": { eyebrow: "New", title: "Spring", intro: "Light layers.", image, meta: [{ label: "Season", value: "SS26" }] },
  "hero.playground": { title: "Play", items: [{ id: "a", label: "A", image }] },
  "hero.spotlight": { titleStart: "Build", rotatingWords: ["fast", "well"], description: "Tools for teams.", primaryAction: link },
  "nav.overlay-menu": { brand: "Atelier", links: [link], contact: link },
  "portfolio.index-list": { items: [{ title: "Project", year: "2026", image }] },
  "promo.bar": { message: "Free shipping over $50", href: "/shipping" },
  "proof.quote-band": { quotes: [{ quote: "Lovely.", name: "Ana", role: "Buyer" }] },
  "statement.manifesto": { statement: "We make things last." },
  "stats.band": { stats: [stat], sourceNote: "2026" },
  "story.case-row": { items: [{ title: "Case", summary: "We did it.", href: "/case", image }] },
  "story.case-study": { title: "Case", cover: image, facts: [{ label: "Year", value: "2026" }], chapters: [{ title: "Brief", body: "The brief." }] },
  "story.expand-statement": { statement: "Bigger.", image },
  "story.split-image": { title: "Our story", body: "Since 2010.", image, stats: [stat] },
  "story.sticky-scroll": { heading: "Process", steps: [{ title: "Sketch", body: "Draw.", image }] },
};
