import type { TaskDetail } from "../load-task-detail";
import { DEFAULT_SITE_NAME, HERO_IMAGE_PURPOSE, HOME_ROUTE, MAX_HERO_TITLE_CHARS, MAX_IMAGE_ALT_CHARS } from "./constants";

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

function heroImageOf(task: Pick<TaskDetail, "assetSlots">, title: string): { src?: string; alt: string } {
  const slot = task.assetSlots.find((candidate) => candidate.purpose === HERO_IMAGE_PURPOSE && candidate.finalPath);
  if (!slot?.finalPath) return { alt: title };
  return { src: slot.finalPath, alt: clip(flatten(slot.altText) || title, MAX_IMAGE_ALT_CHARS) };
}

export function defaultHomePage(task: Pick<TaskDetail, "pages" | "assetSlots">) {
  const title = clip(homePurposeOf(task) || DEFAULT_SITE_NAME, MAX_HERO_TITLE_CHARS);
  return {
    order: ["hero"],
    sections: {
      hero: {
        type: "hero.cinematic",
        settings: {
          content: { title, image: heroImageOf(task, title), actions: [] },
          layout: { align: "start", height: "full" },
          style: { scrim: "standard" },
          animation: { entrance: "rise", imageMotion: "zoom" },
        },
      },
    },
  };
}
