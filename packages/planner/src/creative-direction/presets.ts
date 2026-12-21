import type { CreativeDirection } from "@repo/contracts";

const COMPOSITIONS = {
  signature: {
    concept: "One clear focus",
    opening: "Pair a short left-aligned statement with a single offset focal point.",
    rhythm: "Follow wide introductions with narrow, aligned detail rows.",
    typography: "Use one display line and quiet sentence-case labels.",
    imagery: "Natural light, one subject to the right, clear space on the left.",
    mobile: "Lead with the promise and action, then the visual.",
  },
  "soft-glow": {
    concept: "A personal introduction",
    opening: "Center a short invitation over a gently framed detail.",
    rhythm: "Alternate intimate details with spacious narrative bands.",
    typography: "Use soft display headings above short conversational paragraphs.",
    imagery: "Warm diffuse daylight, tactile close-ups and uncluttered surroundings.",
    mobile: "Place a short centered introduction above a square detail.",
  },
  "bold-pop": {
    concept: "A graphic statement",
    opening: "Anchor a bold headline to the lower edge of an asymmetric field.",
    rhythm: "Break broad color fields with compact, left-aligned lists.",
    typography: "Set oversized keywords against small plain labels.",
    imagery: "Crisp edges, directional light, tight bold crops and solid backgrounds.",
    mobile: "Break the headline into short lines and keep labels outside the image.",
  },
  midnight: {
    concept: "In the spotlight",
    opening: "Frame one focal point with dark negative space and a small caption.",
    rhythm: "Move from a dramatic wide view to a sequence of precise details.",
    typography: "Use high-contrast headlines and restrained technical captions.",
    imagery: "Low-key studio light, rim highlights and an isolated subject.",
    mobile: "Keep the subject centered and move the caption below it.",
  },
  editorial: {
    concept: "A field guide",
    opening: "Lead with a magazine masthead and an inset photograph.",
    rhythm: "Alternate measured reading columns with captioned spreads.",
    typography: "Pair expressive titles with restrained reading text.",
    imagery: "Documentary framing and soft side lighting.",
    mobile: "Keep captions beside their subject in a single reading column.",
  },
} satisfies Record<string, Partial<CreativeDirection>>;

export type CompositionId = keyof typeof COMPOSITIONS;

export function presetDirection(id: CompositionId, trade: string): CreativeDirection {
  return {
    ...COMPOSITIONS[id],
    audience: `Visitors exploring this ${trade} business`,
    conversion: "Isolate the planned primary action beside the detail that informs it.",
    motion: "Use a brief opacity transition only where it supports the focal point.",
  };
}
