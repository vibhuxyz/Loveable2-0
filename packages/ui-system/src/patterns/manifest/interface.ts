import type { PatternEntry } from "../types";

const CAROUSEL_FILES = [
  "carousel/circle-slides.tsx",
  "carousel/hero-slides.tsx",
  "carousel/product-rail.tsx",
  "carousel/use-carousel.ts",
] as const;
const DASHBOARD_FILES = [
  "dashboard/blocks/block-view.tsx",
  "dashboard/blocks/card-blocks.tsx",
  "dashboard/blocks/chart-blocks.tsx",
  "dashboard/blocks/stat-blocks.tsx",
  "dashboard/blocks/table-block.tsx",
  "dashboard/shell-chrome.tsx",
  "dashboard/tones.ts",
  "dashboard/types.ts",
  "page/section-shell-settings.ts",
  "page/section-tones.ts",
] as const;
const MODAL_FILES = [
  "modal/location-modal.tsx",
  "modal/offer-modal.tsx",
  "modal/product-modal.tsx",
  "modal/upload-modal.tsx",
] as const;
const HEADER_FILES = ["nav/header-parts.tsx", "nav/header-variants.tsx"] as const;

export const INTERFACE_PATTERNS: readonly PatternEntry[] = [
  {
    id: "nav.header",
    file: "nav/site-header.tsx",
    exportName: "SiteHeader",
    requires: [...HEADER_FILES],
    effects: [],
    motion: "none",
    usage:
      "Site header in five variants: delivery (status, hours, address, wide search, cart), location bar, fashion (uppercase categories, search, icon actions), stacked (utility bar, centred brand, category menus) and dark sport. Shops, food delivery, marketplaces.",
    antiPatterns: ["More than eight top-level links", "A search box with no search page behind it", "Invented opening hours or addresses"],
  },
  {
    id: "carousel.slider",
    file: "carousel/carousel-slider.tsx",
    exportName: "CarouselSlider",
    requires: [...CAROUSEL_FILES],
    effects: [],
    motion: "subtle",
    usage:
      "Slider in four variants: full-bleed hero slides with dots, hero slides with a thumbnail strip, one circular image in focus with neighbours peeking, and a product rail with badges, prices and a View all end card. Campaign heroes, collections, galleries.",
    antiPatterns: ["More than six hero slides", "Autoplay faster than five seconds", "Slides that repeat the same photo", "Text that is only inside the image"],
  },
  {
    id: "modal.dialog",
    file: "modal/dialog-section.tsx",
    exportName: "DialogSection",
    requires: [...MODAL_FILES],
    effects: [],
    motion: "none",
    usage:
      "A trigger button that opens a dialog in one of four layouts: image upload with a gallery, pincode and saved addresses, product quick view with options and quantity, or a split offer with plan cards. Profile editors, delivery apps, shops, subscriptions.",
    antiPatterns: ["Opening on page load", "A dialog with no way to close it", "Invented prices or saved addresses presented as real"],
  },
  {
    id: "dashboard.shell",
    file: "dashboard/dashboard-shell.tsx",
    exportName: "DashboardShell",
    requires: [...DASHBOARD_FILES],
    effects: [],
    motion: "none",
    usage:
      "Application shell in three layouts (dark sidebar workspace, dark top-bar operations app, light sidebar analytics) holding blocks: stat tiles, record table with status badges, record cards, filter chips, schedule timeline, bar and bubble charts, activity list, banner and prompt box. Admin tools, hotel or restaurant back offices, analytics.",
    antiPatterns: ["Presenting sample figures as real data", "More than ten blocks", "Charts with no text alternative", "Using it as a public marketing page"],
  },
];
