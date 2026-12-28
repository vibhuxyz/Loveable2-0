export interface ShowcaseShot {
  readonly src: string;
  readonly alt: string;
}

export const SHOWCASE_SHOT_WIDTH = 768;
export const SHOWCASE_SHOT_HEIGHT = 432;

export const SHOWCASE_COLUMNS: readonly (readonly ShowcaseShot[])[] = [
  [
    { src: "/showcase/build-1f3e8b31.webp", alt: "Product landing page" },
    { src: "/showcase/hiring-02c72ea0.webp", alt: "Hiring platform" },
    { src: "/showcase/pulse-f54b9416.webp", alt: "Analytics dashboard" },
  ],
  [
    { src: "/showcase/sound-b4751fcc.webp", alt: "Music app" },
    { src: "/showcase/studio-1831efa5.webp", alt: "Creative studio site" },
    { src: "/showcase/hiring-alt-9b3ad9a4.webp", alt: "Job board" },
  ],
] as const;

export const PROVIDER_LABELS = { google: "Google", github: "GitHub" } as const;

export const AUTH_PATHS = { login: "/sign-in", register: "/sign-up" } as const;
