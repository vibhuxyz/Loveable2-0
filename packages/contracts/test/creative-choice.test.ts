import { describe, expect, it } from "bun:test";
import {
  CHOOSE_MYSELF_OPTION,
  CREATIVE_CHOICE_NEEDS,
  DECIDE_FOR_ME_OPTION,
  IMAGE_CHOICE_AUTO,
  IMAGE_CHOICE_MANUAL,
  isDecideForMe,
  resolveImageChoice,
} from "../src";

const IMAGES = CREATIVE_CHOICE_NEEDS.images;

describe("creative choice", () => {
  it("treats decide for me and a skipped answer as decide, everything else as choose", () => {
    expect(isDecideForMe({ [IMAGES]: DECIDE_FOR_ME_OPTION }, IMAGES)).toBe(true);
    expect(isDecideForMe({ [IMAGES]: "skip" }, IMAGES)).toBe(true);
    expect(isDecideForMe({ [IMAGES]: CHOOSE_MYSELF_OPTION }, IMAGES)).toBe(false);
    expect(isDecideForMe({}, IMAGES)).toBe(false);
    expect(isDecideForMe(undefined, IMAGES)).toBe(false);
  });
});

describe("resolveImageChoice", () => {
  it("defaults to auto when nothing was chosen", () => {
    expect(resolveImageChoice({})).toBe(IMAGE_CHOICE_AUTO);
    expect(resolveImageChoice({ answers: { other: "x" } })).toBe(IMAGE_CHOICE_AUTO);
  });

  it("uses an explicit choice over everything else", () => {
    expect(resolveImageChoice({ imageChoice: IMAGE_CHOICE_MANUAL, answers: { [IMAGES]: DECIDE_FOR_ME_OPTION } })).toBe(IMAGE_CHOICE_MANUAL);
    expect(resolveImageChoice({ imageChoice: IMAGE_CHOICE_AUTO, answers: { [IMAGES]: CHOOSE_MYSELF_OPTION } })).toBe(IMAGE_CHOICE_AUTO);
  });

  it("keeps old sessions working through their image-choice answer", () => {
    expect(resolveImageChoice({ answers: { [IMAGES]: CHOOSE_MYSELF_OPTION } })).toBe(IMAGE_CHOICE_MANUAL);
    expect(resolveImageChoice({ answers: { [IMAGES]: DECIDE_FOR_ME_OPTION } })).toBe(IMAGE_CHOICE_AUTO);
    expect(resolveImageChoice({ answers: { [IMAGES]: "skip" } })).toBe(IMAGE_CHOICE_AUTO);
  });
});
