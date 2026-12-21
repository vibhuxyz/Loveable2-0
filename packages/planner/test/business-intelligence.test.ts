import { expect, test } from "bun:test";
import { BlueprintSchema } from "@repo/contracts";
import {
  appNeedsDatabase, buildContentPrompt, buildIntentPrompt, buildThemesPrompt, detectNeeds,
  discoveryCandidates, extractFacts, planBlueprint, resolveRequirements, selectIntakeQuestions,
} from "../src";

const HOME = "build full stack website for my business card that show and tell about business like our business rk home panners we male ghar ka nakasha and we do other stuff realted to home building 3d 2d napi eveyrthing";

function resolve(prompt: string, answers: Record<string, string> = {}) {
  const blueprint = BlueprintSchema.parse({
    blueprintVersion: 1,
    intent: { type: "new-app", domain: "other", complexity: "medium" },
    stack: { framework: "next", db: "none", orm: "none", auth: "authjs", styling: "tailwind" },
    pages: [{ route: "/", purpose: "Home", components: ["Hero"] }],
    theme: { preset: "minimal", primary: "#111827" },
  });
  return resolveRequirements({ blueprint, prompt, answers, needs: detectNeeds(prompt) }).blueprint;
}

test("a Hinglish business card brief plans a full-stack residential service site", () => {
  const blueprint = resolve(HOME);
  expect(blueprint.design.business?.name).toBe("rk home panners");
  expect(blueprint.design.business?.services).toEqual(["House floor plans", "2D drawings", "3D visualization", "Site measurement"]);
  expect(blueprint.projectType).toBe("business-site");
  expect(blueprint.stack.db).toBe("mongodb");
  expect(blueprint.pages[0]?.components).toContain("Services");
  expect(blueprint.pages.some((page) => page.route === "/contact")).toBe(true);
  expect(blueprint.features).not.toContain("payments");
  expect(planBlueprint(blueprint).ok).toBe(true);
});

test("business cards alone never imply card payments or a database", () => {
  expect(extractFacts("business card website").signals.paymentsMentioned).toBe(false);
  expect(appNeedsDatabase("business card website for a home planner")).toBe(false);
  expect(extractFacts("Business card site with credit card payments").signals.paymentsMentioned).toBe(true);
});

test("Hinglish and Hindi service terms reach each planning stage", () => {
  const prompt = "मेरे लिए घर का नक्शा और नापी की वेबसाइट बनाओ";
  for (const text of [buildContentPrompt(prompt), buildIntentPrompt(prompt), buildThemesPrompt({ prompt })]) {
    expect(text).toContain("House floor plans");
    expect(text).toContain("Site measurement");
    expect(text).not.toContain("3D visualization");
  }
});

test("only requested work is advertised, corrections win and optional features stay optional", () => {
  const blueprint = resolve("Static website for RK Home Planners, ghar ka naksha, 2D only, no 3D or site measurement", {
    "business-name": "RK Home Planners", "primary-action": "Message on WhatsApp",
  });
  expect(blueprint.design.business?.services).toEqual(["House floor plans", "2D drawings"]);
  expect(blueprint.design.business?.action).toBe("Message on WhatsApp");
  expect(blueprint.entities).toEqual([]);
  expect(blueprint.pages.some((page) => page.route.startsWith("/admin"))).toBe(false);
});

test("prefills contact information and avoids asking about an already chosen channel", () => {
  const prompt = HOME + ". Message on WhatsApp +91 9876543210";
  const catalog = discoveryCandidates(prompt);
  const selection = selectIntakeQuestions({ prompt, catalog, answers: {}, complexity: 7, decisions: [], known: {} });
  expect(selection.questions.map((item) => item.need)).toEqual(["business-contacts"]);
  const contact = selection.questions[0];
  expect(contact?.options).toContain("Address");
  expect(contact?.prefill?.WhatsApp).toBe("+91 9876543210");
});

test("keeps unrelated tools and commerce separate from service planning", () => {
  expect(resolve("Build a 3D software architecture diagram editor").design.business).toBeUndefined();
  expect(resolve("Make a home decor marketplace selling 3D prints").design.business).toBeUndefined();
  expect(resolve("Build a salon website for haircuts").design.business?.services).toEqual(["Haircuts"]);
});

test("a completed service brief suppresses duplicate model questions", () => {
  const prompt = HOME + ". Based in Ranchi and serving clients. Call us. Phone +91 9876543210. Email info@example.test. Address: Main Road, Ranchi.";
  expect(resolve(prompt).design.business?.locality).toBe("Ranchi");
  const decisions = ["business-name", "business-contacts", "primary-action", "image-choice"].map((need) => ({
    need, label: need, text: "Pick one", options: ["One", "Two"], defaultOptionIndex: 0, impact: "high" as const,
  }));
  const input = { prompt, decisions, catalog: discoveryCandidates(prompt), answers: {}, complexity: 7, known: {} };
  expect(selectIntakeQuestions(input).questions).toEqual([]);
});

test("full-stack enquiry forms get a storage plan, direct links do not", () => {
  const form = resolve(HOME, { "primary-action": "Fill an enquiry form" });
  expect(form.entities.some((item) => item.name === "Enquiry")).toBe(true);
  expect(form.pages.find((page) => page.route === "/contact")?.components).toContain("EnquiryForm");
  expect(resolve(HOME, { "primary-action": "Call you" }).entities.some((item) => item.name === "Enquiry")).toBe(false);
});

test("non-service prompts and negated phrases do not become sales claims", () => {
  expect(resolve("Build an app for editing floor plans").design.business).toBeUndefined();
  expect(resolve("Make a home planning website. 2D plans, no 3D. No booking.").design.business?.services).toEqual(["2D drawings"]);
  expect(resolve("Create a website for a barber shop").design.business?.industry).toBe("Salon");
  expect(discoveryCandidates("Create a website for a barber shop").map((item) => item.need)).not.toContain("ordering-mode");
});

test("short bilingual service descriptions distinguish planning work from software", () => {
  expect(resolve("Website for our 2D/3D naksha and नापी services").design.business?.services)
    .toEqual(["House floor plans", "2D drawings", "3D visualization", "Site measurement"]);
  expect(resolve("Build a home design app for drawing floor plans").design.business).toBeUndefined();
});

test("a service keyword preserves explicit portfolio and software requests", () => {
  expect(resolve("Build a wedding photographer portfolio").projectType).toBe("portfolio");
  expect(resolve("Build a staff dashboard for a salon").projectType).toBe("saas");
  expect(resolve("Build a wedding photographer website").design.business?.industry).toBe("Photography");
  expect(resolve("Build a website for a plumber").design.business?.services).toEqual(["Plumbing"]);
});

test("cards keep requested interactions and the wedding invitation preserves both names", () => {
  const wedding = resolve("Wedding invitation card website for Tara and Aman, add a carousel and an RSVP modal");
  expect(wedding.design.business?.name).toBe("Tara and Aman");
  expect(wedding.pages[0]?.components).toEqual(expect.arrayContaining(["Carousel", "Modal"]));
  expect(extractFacts("Personal card with debit card payments").signals.paymentsMentioned).toBe(true);
});

test("invitation guests do not imply customer accounts", () => {
  expect(appNeedsDatabase("Make a wedding invitation card with guest information")).toBe(false);
  expect(appNeedsDatabase("Make a wedding invitation with guest accounts")).toBe(true);
});
