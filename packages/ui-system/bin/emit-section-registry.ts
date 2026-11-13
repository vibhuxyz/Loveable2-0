#!/usr/bin/env bun
import path from "node:path";
import { PATTERNS } from "../src/patterns/manifest";

const OUTPUT = path.resolve(import.meta.dir, "../patterns/page/section-registry.generated.tsx");
const HERO_ID = "hero.cinematic";

const entries = [...PATTERNS]
  .filter((pattern) => pattern.id !== HERO_ID)
  .sort((left, right) => (left.id < right.id ? -1 : 1))
  .map((pattern) => {
    const modulePath = `@/components/patterns/${pattern.file.replace(/\.tsx?$/, "")}`;
    return `  ${JSON.stringify(pattern.id)}: dynamic(() => import(${JSON.stringify(modulePath)}).then((loaded) => loaded.${pattern.exportName} as unknown as ComponentType<Record<string, unknown>>)),`;
  })
  .join("\n");

const contents = `import dynamic from "next/dynamic";
import type { ComponentType } from "react";

export const SECTION_COMPONENTS: Readonly<Record<string, ComponentType<Record<string, unknown>>>> = {
${entries}
};
`;

await Bun.write(OUTPUT, contents);
console.log("  ✓ patterns/page/section-registry.generated.tsx");
