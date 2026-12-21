import type { runShowcase } from "./run";

type Trial = Awaited<ReturnType<typeof runShowcase>>;

function design({ result }: Trial): string[] {
  if (!result) return ["No plan returned."];
  const { profile, style, sections, pages } = result;
  return [
    `**Audience** · ${profile?.audience ?? "Unspecified"}`,
    ...(profile?.presentation ? [`**Design** · ${profile.presentation.direction}`] : []),
    ...(profile?.services.length ? [`**Services** · ${profile.services.join(", ")}`] : []),
    ...(profile?.action ? [`**Primary action** · ${profile.action}`] : []),
    `**Imagery** · ${profile?.imagery ?? "Unspecified"}`,
    `**Home layout** · ${sections.join(" → ")}`,
    `**Style** · ${style ? [style.density, style.typographyStyle, style.imageTreatment, "motion " + style.motionLevel].join(" · ") : "Unspecified"}`,
    `**Home components** · ${pages.find((page) => page.route === "/")?.components.join(", ") ?? "None"}`,
    `**Intake candidates** · ${result.questions.join(", ") || "None"}`,
    `**Build** · ${result.type} · database ${result.storage} · ${result.taskCount} tasks · ${pages.map((page) => page.route).join(", ")}`,
  ];
}

function entry(trial: Trial): string {
  const { example, checks, passed, stop, result } = trial;
  const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
  const count = Object.keys(checks).length;
  const name = result?.profile?.name;
  return [
    `## ${result?.profile?.industry ?? example.id}${name ? " · " + name : ""}`,
    `> ${example.prompt}`,
    `**${passed ? "PASS" : "FAIL"}** · ${count - failed.length}/${count} checks · agent ${stop} · \`${example.id}\`${failed.length ? " · failed " + failed.join(", ") : ""}`,
    design(trial).map((line) => "- " + line).join("\n"),
  ].join("\n\n");
}

export function report(trials: readonly Trial[]): string {
  const passed = trials.filter((trial) => trial.passed).length;
  return [
    "# Website planner and agent evaluations",
    `**${passed} of ${trials.length} scenarios passed.** Each starts from the same one-page draft with a Hero and no database. A scripted provider calls a planning tool through Appwright’s agent loop. The planner resolves the prompt, selects sections and compiles the task graph. The entries below show its returned plans.`,
    "Each case checks the category, expected home component, guidance in all three planning prompts, intake questions, database scope, absence of payments and checkout, task compilation, section selection, single-page scope without unsolicited carousels or modals for cards and invitations, and delivery of the tool result through the loop.",
    "Guidance checks look for expected terms. They cannot establish that a model will follow the instructions. This offline run did not generate websites, fetch photos, or score rendered visual quality.",
    "The scenario IDs below also work with the opt-in site evaluation command via `--briefs`. Live generation requires a configured provider, Playwright and the database adapter. It is outside this report.",
    "Regenerate from the repository root with `bun packages/agent-evals/src/showcase/cli.ts > docs/showcase-evals.md`.",
    ...trials.map(entry),
  ].join("\n\n") + "\n";
}
