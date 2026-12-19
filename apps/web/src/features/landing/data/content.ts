import type { NavLink, QuickPrompt } from "../types";

export const NAV_LINKS: NavLink[] = [
  { label: "Product", href: "#how" },
  { label: "Templates", href: "#templates" },
  { label: "Platform", href: "#platform" },
  { label: "Workspace", href: "#workspace" },
  { label: "Pricing", href: "#pricing" },
  { label: "Agents", href: "#platform", badge: { label: "NEW", tone: "accent" } },
  { label: "Deploy", href: "#platform", badge: { label: "BETA", tone: "neutral" } },
];

export const DEFAULT_PROMPT =
  "Build me an ecommerce app with login, products, cart, Stripe payments, admin dashboard and deployment.";

export const QUICK_PROMPTS: QuickPrompt[] = [
  {
    label: "Ecommerce + Stripe",
    prompt: DEFAULT_PROMPT,
  },
  {
    label: "Internal CRM",
    prompt:
      "Build an internal CRM with contacts, deal pipeline, team roles, activity log and CSV import.",
  },
  {
    label: "AI support desk",
    prompt:
      "Build an AI support desk with ticket inbox, knowledge base retrieval, escalation rules and analytics.",
  },
  {
    label: "Marketplace with payouts",
    prompt:
      "Build a two-sided marketplace with seller onboarding, listings, escrow checkout and Stripe Connect payouts.",
  },
];

export const STACK_BADGES = ["Next.js", "MongoDB", "Stripe"] as const;
