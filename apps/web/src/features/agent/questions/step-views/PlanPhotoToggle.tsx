import { IMAGE_CHOICE_AUTO, IMAGE_CHOICE_MANUAL, type ImageChoice } from "@repo/contracts";
import { countLabel } from "./plan-summary";

interface PlanPhotoToggleProps {
  imageCount: number;
  imageChoice: ImageChoice;
  onChange: (imageChoice: ImageChoice) => void;
}

export function PlanPhotoToggle({ imageCount, imageChoice, onChange }: PlanPhotoToggleProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground-secondary transition-colors hover:text-foreground">
      <input
        type="checkbox"
        checked={imageChoice === IMAGE_CHOICE_MANUAL}
        onChange={(event) => onChange(event.target.checked ? IMAGE_CHOICE_MANUAL : IMAGE_CHOICE_AUTO)}
        className="mt-0.5 size-4 accent-info"
      />
      <span>
        <span className="text-foreground">Pick photos myself</span>
        <span className="mt-0.5 block text-xs text-muted">
          Otherwise I choose matching photos for the {countLabel(imageCount, "photo")}.
        </span>
      </span>
    </label>
  );
}
