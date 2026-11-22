import { SIMPLE_COMPLEXITY_MAX, SIMPLE_REQUEST_WORDS } from "./constants";

export function isSimpleRequest(prompt: string, complexity: number): boolean {
  return complexity <= SIMPLE_COMPLEXITY_MAX || SIMPLE_REQUEST_WORDS.test(prompt);
}
