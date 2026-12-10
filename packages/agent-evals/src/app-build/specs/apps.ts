import { TODO_CONTRACT_PROMPT, TODO_OPEN_PROMPT } from "./todo-prompts";
import type { AppSpec } from "./types";

export const APP_SPECS = [
  {
    id: "shop",
    prompt:
      "A ceramics shop where customers browse products, sign up and sign in, and an admin manages the product catalog with names, prices and images.",
    isImageUploadExpected: true,
    checks: "modules",
  },
  {
    id: "crm",
    prompt:
      "A small-business CRM where sales reps sign in, manage their contacts and deals, and an admin manages all contacts and deals and the team.",
    isImageUploadExpected: false,
    checks: "modules",
  },
  {
    id: "booking",
    prompt:
      "A salon booking app where customers sign up, browse services and book appointments, and an admin manages the services and all bookings.",
    isImageUploadExpected: false,
    checks: "modules",
  },
  { id: "todo", prompt: TODO_CONTRACT_PROMPT, isImageUploadExpected: false, checks: "todo-api" },
  { id: "todo-open", prompt: TODO_OPEN_PROMPT, isImageUploadExpected: false, checks: "todo-ui" },
] as const satisfies readonly AppSpec[];
