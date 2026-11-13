import type { TaskDetail } from "../load-task-detail";
import { DEFAULT_SITE_NAME, HOME_ROUTE, MAX_HERO_TITLE_CHARS } from "./constants";

function flatten(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

export function homePurposeOf(task: Pick<TaskDetail, "pages">): string {
  const purpose = task.pages.find((page) => page.route === HOME_ROUTE)?.purpose ?? task.pages[0]?.purpose ?? "";
  return flatten(purpose);
}

export function defaultHomePage(task: Pick<TaskDetail, "pages">) {
  const title = clip(homePurposeOf(task) || DEFAULT_SITE_NAME, MAX_HERO_TITLE_CHARS);
  return {
    order: ["hero"],
    sections: {
      hero: {
        type: "hero.cinematic",
        settings: {
          content: { title, image: { alt: title }, actions: [] },
          layout: { align: "start", height: "full" },
          style: { scrim: "standard" },
          animation: { entrance: "rise", imageMotion: "zoom" },
        },
      },
    },
  };
}
