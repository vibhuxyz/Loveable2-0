import { businessReference } from "@repo/contracts";
import { businessProfile } from "./profile";

export function businessGuidance(prompt: string, answers?: Readonly<Record<string, string>>): string[] {
  const profile = businessProfile(prompt, answers);
  if (!profile) return [];
  if (profile.presentation) return [
    ...businessReference(profile),
    "Follow the presentation direction unless the user specifies otherwise. Respect their language and scope. Cards and invitations default to one page.",
    "Avoid unrelated storefront, booking, checkout and account flows. Use decorative imagery when authentic work or portraits are missing.",
  ];
  return [
    ...businessReference(profile),
    "For a business presentation site, prioritize the services, the owner's actual work and one clear enquiry path. Respect single-page and static constraints.",
    "A business card means an introduction. Do not infer checkout, scheduling or accounts from it. Use the user's requested language. Translate service terms without changing names.",
    "For a requested full-stack enquiry form plan stored enquiries and owner management. Use a direct link for calls or WhatsApp. Do not invent contact details.",
  ];
}
