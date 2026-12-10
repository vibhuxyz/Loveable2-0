import {
  CHOOSE_MYSELF_OPTION,
  CREATIVE_CHOICE_NEEDS,
  IMAGE_CHOICE_AUTO,
  IMAGE_CHOICE_MANUAL,
  type ImageChoice,
} from "./constants";
import { isDecideForMe } from "./is-decide-for-me";

export function resolveImageChoice(input: {
  readonly imageChoice?: ImageChoice | undefined;
  readonly answers?: Readonly<Record<string, string>> | undefined;
}): ImageChoice {
  if (input.imageChoice) return input.imageChoice;
  const legacyAnswer = input.answers?.[CREATIVE_CHOICE_NEEDS.images];
  if (legacyAnswer === undefined) return IMAGE_CHOICE_AUTO;
  if (legacyAnswer === CHOOSE_MYSELF_OPTION) return IMAGE_CHOICE_MANUAL;
  return isDecideForMe(input.answers, CREATIVE_CHOICE_NEEDS.images) ? IMAGE_CHOICE_AUTO : IMAGE_CHOICE_MANUAL;
}
