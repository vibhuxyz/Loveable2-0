import { PLAN_PREVIEW_LIMITS, type ImageChoice, type PlanPreview } from "@repo/contracts";
import type { ChoiceDraft } from "../types";
import { ChoiceQuestionStep } from "./ChoiceQuestionStep";
import { PlanCostNote } from "./PlanCostNote";
import { PageWireframe } from "./PageWireframe";
import { PlanPhotoToggle } from "./PlanPhotoToggle";
import { countLabel, summarizePlan, type PlanPageSummary } from "./plan-summary";
import { PlanSketch } from "./plan-sketch";

export const PLAN_APPROVE_OPTION = "Looks good — build it";
export const PLAN_PICK_DESIGN_OPTION = "Pick the design myself";
export const PLAN_PICK_DESIGN_INDEX = 1;

interface PlanReviewStepProps {
  stepId: string;
  plan: PlanPreview;
  draft: ChoiceDraft | undefined;
  error: string | undefined;
  imageChoice: ImageChoice;
  onChange: (draft: ChoiceDraft) => void;
  onImageChoiceChange: (imageChoice: ImageChoice) => void;
}

function describePage(page: PlanPageSummary): string {
  const photoNote = page.imageCount > 0 ? ` · ${countLabel(page.imageCount, "photo")}` : "";
  return `${page.purpose} · ${countLabel(page.sections.length, "part")}${photoNote}`;
}

function renderPage(page: PlanPageSummary) {
  return <PageWireframe title={page.title} sections={page.sections} />;
}

function Overview({ plan }: { plan: PlanPreview }) {
  const overview = summarizePlan(plan);
  const photoNote = overview.imageCount > 0 ? `, with ${countLabel(overview.imageCount, "photo")} to place` : "";
  return (
    <div className="space-y-2">
      <div>
        <h3 className="text-[15px] leading-snug font-medium text-foreground">Here is what I will build</h3>
        <p className="mt-1 text-xs text-muted">
          {countLabel(overview.pages.length, "page")}{photoNote}. A rough sketch of each page; blue boxes are where photos go.
        </p>
      </div>
      <PlanSketch pages={overview.pages} renderPage={renderPage} describePage={describePage} />
      {plan.estimatedCostCredits !== undefined && <PlanCostNote estimatedCostCredits={plan.estimatedCostCredits} />}
      {plan.features.length > 0 && (
        <p className="text-xs text-muted">
          <span className="text-foreground-secondary">Also included:</span> {plan.features.join(" · ")}
        </p>
      )}
    </div>
  );
}

export function PlanReviewStep({ stepId, plan, draft, error, imageChoice, onChange, onImageChoiceChange }: PlanReviewStepProps) {
  const { imageCount } = summarizePlan(plan);
  return (
    <div className="space-y-5">
      <Overview plan={plan} />
      <div className="border-t border-border-soft pt-4">
        <ChoiceQuestionStep
          stepId={stepId}
          label="Plan"
          text={`Does this ${plan.pages.length}-page plan look right?`}
          options={[PLAN_APPROVE_OPTION, PLAN_PICK_DESIGN_OPTION]}
          isMultiple={false}
          draft={draft}
          error={error}
          otherLabel="Change something"
          maxOtherChars={PLAN_PREVIEW_LIMITS.maxFeedbackChars}
          onChange={onChange}
        />
        {imageCount > 0 && (
          <div className="mt-3">
            <PlanPhotoToggle imageCount={imageCount} imageChoice={imageChoice} onChange={onImageChoiceChange} />
          </div>
        )}
      </div>
    </div>
  );
}
