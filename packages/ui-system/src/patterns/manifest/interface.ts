import type { PatternEntry } from "../types";

const CAROUSEL_FILES = [
  "carousel/banner-slides.tsx",
  "carousel/circle-slides.tsx",
  "carousel/hero-slides.tsx",
  "carousel/product-rail.tsx",
  "carousel/stories-slides.tsx",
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
const CATEGORY_FILES = ["categories/category-parts.tsx", "categories/category-variants.tsx"] as const;
const FOOTER_FILES = ["footer/fit-wordmark.tsx", "footer/footer-parts.tsx", "footer/footer-variants.tsx"] as const;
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
      "Slider in six variants: full-bleed hero slides with dots, hero slides with a thumbnail strip, one circular image in focus with neighbours peeking, customer stories with quotes, ratings and a trust strip, promo banner cards with a Powered by sponsor chip and a counter, and a product rail with badges, prices and a View all end card. Campaign heroes, collections, galleries.",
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
  {
    id: "categories.browse",
    file: "categories/category-browser.tsx",
    exportName: "CategoryBrowser",
    requires: [...CATEGORY_FILES],
    effects: [],
    motion: "none",
    usage:
      "Category navigation in six variants: centred cut-out images with labels, a compact bordered strip of round icons, a grid of round plates with optional NEW or Pre order badges, a scrolling row with arrow buttons, large tinted tiles in a swipe row, and grouped sections with a heading per group. Department, cuisine and collection entry points.",
    antiPatterns: ["More than 24 categories in a row variant", "Categories that link to empty pages", "Plates with product photos that are not square-cropped"],
  },
  {
    id: "footer.site",
    file: "footer/site-footer.tsx",
    exportName: "SiteFooter",
    requires: [...FOOTER_FILES],
    effects: [],
    motion: "none",
    usage:
      "Footer in five variants: newsletter with link columns, currency, social and payment badges over a giant wordmark; brand with columns and app badges; service strip with about text; spotlight grid of quick links; contact footer with an app promo banner. Shops, delivery apps, marketplaces.",
    antiPatterns: ["Invented phone numbers, addresses or policies", "More than five link columns", "Payment badges for methods the shop does not accept"],
  },
];
