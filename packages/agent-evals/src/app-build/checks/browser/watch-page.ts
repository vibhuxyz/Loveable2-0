import type { Page } from "playwright-core";
import type { ServerErrorLog } from "../support";
import { HYDRATION_MESSAGE, MAX_LISTED_PAGE_ERRORS, MAX_PAGE_ERROR_CHARS } from "./constants";

export interface PageWatch {
  readonly hydrationErrors: () => readonly string[];
  readonly pageErrors: () => readonly string[];
}

function clip(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, MAX_PAGE_ERROR_CHARS);
}

export function watchPage(page: Page, serverErrors: ServerErrorLog): PageWatch {
  const hydration: string[] = [];
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && HYDRATION_MESSAGE.test(message.text())) hydration.push(clip(message.text()));
  });
  page.on("pageerror", (error) => {
    (HYDRATION_MESSAGE.test(error.message) ? hydration : errors).push(clip(error.message));
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    serverErrors.record({ method: response.request().method(), path: url.pathname, status: response.status() });
  });
  return {
    hydrationErrors: () => hydration.slice(0, MAX_LISTED_PAGE_ERRORS),
    pageErrors: () => errors.slice(0, MAX_LISTED_PAGE_ERRORS),
  };
}
