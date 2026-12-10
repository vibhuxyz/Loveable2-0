import { IMAGE_CHOICE_AUTO, IMAGE_CHOICE_MANUAL, type ImageChoice } from "@repo/contracts";
import type { PlanApproval } from "../../intake/types";
import type { ChoiceDraft } from "../types";
import { PLAN_PICK_DESIGN_INDEX } from "../step-views";

export function planApprovalFrom(draft: ChoiceDraft | undefined, imageChoice: ImageChoice): PlanApproval {
  const isPickingDesign = draft?.selectedOptionIndexes.includes(PLAN_PICK_DESIGN_INDEX) ?? false;
  return { design: isPickingDesign ? "manual" : "auto", images: imageChoice };
}

export function toggledImageChoice(isPickingPhotos: boolean): ImageChoice {
  return isPickingPhotos ? IMAGE_CHOICE_MANUAL : IMAGE_CHOICE_AUTO;
}
