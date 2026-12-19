export const RESUME_PROMPT = "Continue building the remaining tasks in the plan until complete.";

const STOP_CONTEXT_INTRO = "The last run stopped because: ";
const LAST_REQUEST_INTRO = "My last request, which that run did not finish: ";
const MAX_LAST_REQUEST_CHARS = 1200;

function flatten(text: string | undefined): string {
  return text?.replace(/\s+/g, " ").trim() ?? "";
}

export function resumePrompt(stopDetail?: string, lastRequest?: string): string {
  const detail = flatten(stopDetail);
  const request = flatten(lastRequest).slice(0, MAX_LAST_REQUEST_CHARS);
  const parts = [RESUME_PROMPT, ...(request ? [`${LAST_REQUEST_INTRO}${request}`] : []), ...(detail ? [`${STOP_CONTEXT_INTRO}${detail}`] : [])];
  return parts.join("\n\n");
}

export function isResumePrompt(prompt: string): boolean {
  return prompt.trim().startsWith(RESUME_PROMPT);
}
