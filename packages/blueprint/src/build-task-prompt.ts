import { isPhotoSlot, renderGatewayRouteList } from "@repo/contracts";
import { formatEvidenceBrief, formatSectionBrief } from "@repo/ui-system";
import { creativeBrief, formatArtDirection } from "./art-direction";
import { pageRouteOf } from "./asset-hints";
import type { TaskDetail } from "./load-task-detail";
import {
  ACCOUNT_SETTINGS_LINES,
  AUTH_TASK_LINES,
  COMPONENT_TASK_LINES,
  RESPONSIVE_TASK_LINES,
  contractLines,
  SHELL_AUTH_LINES,
  SHELL_TASK_LINES,
} from "./role-lines";

export const PAGE_UI_ACCEPTANCE = [
  "Import Modal, Carousel, toast, PageSkeleton and Spinner from src/components/ui when this task uses them. Do not hand-roll them.",
  "Add a sibling loading.tsx that renders PageSkeleton.",
  "Call toast.success or toast.error after every form submit.",
  "Use Modal or ConfirmModal for any popup.",
  "Next.js 16 passes params and searchParams to a page as Promises. Type them as Promise<...> (or use PageProps<'/route'>) and await them in an async server page, or read them with use() from react in a client page. Never read params.id directly.",
  "Never write or edit files under .next or node_modules. They are generated; when a build error names one, fix the source page it points to.",
  "Do not invent a shop, cart, sample brand, prices, or reviews. A missing image is a neutral placeholder with its alt text. Do not create, read, or rewrite .png, .jpg, .webp, or .gif files.",
];

const SCAFFOLD_ACCEPTANCE = [
  "Do not install packages before they are needed. Add dependencies only when a concrete requirement in the project needs them.",
  "Check whether the existing stack covers the functionality before adding a library. Payments use Appwrite's Razorpay integration gateway; do not install a payment provider SDK. Never install next-auth or zustand unless specifically required by the project plan.",
];

export const PLANNED_PAGE_ACCEPTANCE =
  "Implement only the listed sections. Do not add a review block unless a testimonial section is listed.";

const MAX_PAGE_LINES = 12;
const MAX_PURPOSE_CHARS = 180;
const MAX_TASK_ERROR_CHARS = 1_500;
const MAX_PRODUCT_NAME_CHARS = 60;
const GATEWAY_TASK_TYPES: ReadonlySet<string> = new Set(["payment", "api", "media", "security", "admin"]);
const AUTH_TASK_TYPE = "auth";
const AUTH_FEATURE = "auth";
const ACCOUNT_SETTINGS_ROUTE = /^\/(settings|account)(\/|$)/;

export interface TaskPromptContext {
  readonly skills?: string;
  readonly includeDesign?: boolean;
}

function pageFor(task: TaskDetail) {
  const route = pageRouteOf(task.title);
  return task.pages.find((page) => page.route === route);
}

function uiAcceptanceFor(task: TaskDetail): string[] {
  const type = task.type.toLowerCase();
  if (type === "scaffold") return SCAFFOLD_ACCEPTANCE;
  if (type !== "page") return [];
  const planned = (pageFor(task)?.sections?.length ?? 0) > 0;
  return planned ? [...PAGE_UI_ACCEPTANCE, PLANNED_PAGE_ACCEPTANCE] : PAGE_UI_ACCEPTANCE;
}

function clipText(text: string, maxChars: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= maxChars) return flat;
  return `${flat.slice(0, maxChars - 1).trimEnd()}…`;
}

function productNameLines(productName: string | undefined): string[] {
  const name = productName ? clipText(productName, MAX_PRODUCT_NAME_CHARS) : "";
  return name ? [`Product name (use it as the brand in the header and footer): ${name}`] : [];
}

function productLines(task: TaskDetail): string[] {
  const shown = task.pages.slice(0, MAX_PAGE_LINES);
  const hidden = task.pages.length - shown.length;
  const listed = shown.map((page) => `- ${page.route}: ${clipText(page.purpose, MAX_PURPOSE_CHARS)}`);
  const more = hidden > 0 ? [`(+${hidden} more)`] : [];
  return [
    ...(task.design.business?.name ? ["Use the business profile name in the header and footer."] : productNameLines(task.productName)),
    "Product pages:",
    ...(listed.length > 0 ? listed : ["- none listed"]),
    ...more,
    "Prefer the business profile name, then the product name, then the name in these purposes, and the facts from these purposes. Link only to these routes. Do not invent a shop, cart, catalog, sample brand, prices, reviews, or any link that is not a page here.",
  ];
}

function accountSettingsLines(task: TaskDetail, route: string): readonly string[] {
  const isAccountSettings = ACCOUNT_SETTINGS_ROUTE.test(route) && task.features.includes(AUTH_FEATURE);
  return isAccountSettings ? ACCOUNT_SETTINGS_LINES : [];
}

function compositionLines(task: TaskDetail): string[] {
  const type = task.type.toLowerCase();
  if (type === "page") {
    const page = pageFor(task);
    return page ? [...formatSectionBrief(page, task.design, task.projectId), ...accountSettingsLines(task, page.route)] : [];
  }
  if (type === "app-shell") {
    const accountLines = task.features.includes(AUTH_FEATURE) ? SHELL_AUTH_LINES : [];
    return [...SHELL_TASK_LINES, ...accountLines, ...productLines(task)];
  }
  if (type === "component") return [...COMPONENT_TASK_LINES, ...productLines(task)];
  if (type === "responsive") return [...RESPONSIVE_TASK_LINES, ...productLines(task)];
  if (type === "visual-verification") return formatEvidenceBrief(task.pages);
  return [];
}

function gatewayLines(type: string): string[] {
  if (!GATEWAY_TASK_TYPES.has(type.toLowerCase())) return [];
  return [
    `Integration credentials are server-only. Server code that sends email, takes payments or uploads images calls the Appwrite integration gateway with APPWRITE_API_URL and APPWRITE_INTEGRATION_TOKEN; never place provider secrets or the gateway token in client code, public build variables, source maps, or chat messages.`,
    `Gateway routes: ${renderGatewayRouteList()} Validate all user input on the server.`,
  ];
}

function authLines(type: string): readonly string[] {
  return type.toLowerCase() === AUTH_TASK_TYPE ? AUTH_TASK_LINES : [];
}

const VIRTUAL_RESOURCE = /^(db|port|env|feature):/;

function fileDeclarations(declarations: readonly string[]): string {
  const files = declarations.filter((declaration) => !VIRTUAL_RESOURCE.test(declaration));
  return files.length > 0 ? files.join(", ") : "none";
}

function headerLines(task: TaskDetail): string[] {
  return [
    `You are completing one task of a larger build. Work only inside the files listed below.`,
    ``,
    `Task: ${task.title}`,
    `Type: ${task.type}`,
    `Files you may create or edit (owns): ${task.owns.join(", ")}`,
    `Files you may read for context (reads): ${fileDeclarations(task.reads)}`,
    ``,
    `Read only the files from reads that you need, once each. Write only paths that match owns.`,
    `Do not run installs, tsc or builds: the sandbox has no node_modules, and the workspace is verified after this task.`,
    ...gatewayLines(task.type),
    ...authLines(task.type),
    ...contractLines(task),
    `When the task is complete, stop making tool calls.`,
  ];
}

function cappedError(error: string): string {
  const flat = error.replace(/\s+/g, " ").trim();
  return flat.length <= MAX_TASK_ERROR_CHARS ? flat : `${flat.slice(0, MAX_TASK_ERROR_CHARS - 1).trimEnd()}…`;
}

const DESIGN_REFERENCE_TYPES: ReadonlySet<string> = new Set(["page", "component", "app-shell", "theme", "layout"]);

function referenceLines(task: TaskDetail): string[] {
  const designSystem = task.specification?.designSystem;
  if (!designSystem || !DESIGN_REFERENCE_TYPES.has(task.type.toLowerCase())) return [];
  const colors = designSystem.colors.map((color) => `${color.role}: ${color.hex}`).join(", ");
  return [``, `Visual reference direction: ${designSystem.visualDirection}`, ...(colors ? [`Colors: ${colors}`] : [])];
}

function designLines(task: TaskDetail, skills: string | undefined): string[] {
  const art = formatArtDirection(task.design, task.type);
  return [...(art.length > 0 ? [``, ...art] : []), ...referenceLines(task), ...(skills ? [``, skills] : [])];
}

export function buildTaskPrompt(
  task: TaskDetail,
  previousError: string | undefined,
  context: TaskPromptContext = {},
): string {
  const lines = headerLines(task);
  const acceptance = [...task.acceptance, ...uiAcceptanceFor(task)];
  if (acceptance.length > 0) {
    lines.push(``, `Acceptance criteria (all must hold when you finish):`);
    lines.push(...acceptance.map((criterion) => `- ${criterion}`));
  }
  const composition = compositionLines(task);
  lines.push(...creativeBrief(task.design, {
    type: task.type,
    hasPhotos: task.assetSlots.some(isPhotoSlot),
    pages: task.pages.filter((page) => page.route === pageRouteOf(task.title)),
  }));
  if (composition.length > 0) lines.push(``, ...composition);
  if (task.assetHints.length > 0) {
    lines.push(``, `Images this page needs:`);
    lines.push(...task.assetHints.map((hint) => `- ${hint}`));
  }
  if (context.includeDesign) lines.push(...designLines(task, context.skills));
  if (previousError) {
    lines.push(``, `The previous attempt failed: ${cappedError(previousError)}`, `Fix that and try again.`);
  }
  return lines.join("\n");
}
