import { describe, expect, it } from "bun:test";
import {
  IMAGE_CHOICE_AUTO,
  IMAGE_CHOICE_MANUAL,
  type AssetRequestResponse,
  type PlanPreview,
  type ThemeOption,
} from "@repo/contracts";
import type { IntakeControls, IntakeGate } from "../src/features/agent/intake/types";
import { chooseTheme } from "../src/features/agent/intake/intake-round";
import { approvePlan } from "../src/features/agent/intake/plan-round";
import { INITIAL_INTAKE_DOCK_STATE, intakeDockReducer } from "../src/features/agent/questions/intake-dock/intake-dock-state";
import { planApprovalFrom } from "../src/features/agent/questions/intake-dock/plan-approval";
import { PLAN_PICK_DESIGN_INDEX } from "../src/features/agent/questions/step-views";
import { summarizePlan } from "../src/features/agent/questions/step-views/plan-summary";
import type { OutgoingMessage } from "../src/features/agent/hooks/useSendMessage";
import {
  autoImageBlueprintIds,
  splitAutoImageRequests,
} from "../src/features/agent/questions/chat-dock/auto-image-requests";

const plan = { blueprintId: "bp-1", pages: [], features: [] } as unknown as NonNullable<IntakeGate["plan"]>;

function controlsFor(answers: IntakeGate["answers"]) {
  const delivered: OutgoingMessage[] = [];
  let gate: IntakeGate | null = {
    prompt: "Build a yoga studio site",
    status: "reviewing-plan",
    questions: [],
    asked: [],
    answers,
    error: null,
    afterSeq: 3,
    plan,
  };
  const controls: IntakeControls = {
    get gate() {
      return gate;
    },
    setGate: (value) => {
      gate = typeof value === "function" ? value(gate) : value;
    },
    sessionId: "s1",
    activePromptRef: { current: null },
    deliver: (message) => {
      delivered.push(message);
    },
  };
  return { controls, delivered, current: () => gate };
}

describe("approvePlan", () => {
  it("builds straight away with the design and photos chosen for the user", () => {
    const { controls, delivered, current } = controlsFor({});
    approvePlan(controls, { design: "auto", images: IMAGE_CHOICE_AUTO });
    expect(current()?.status).toBe("sent");
    expect(delivered).toHaveLength(1);
    expect(delivered[0]?.blueprintId).toBe("bp-1");
    expect(delivered[0]?.theme).toBeUndefined();
    expect(delivered[0]?.imageChoice).toBe(IMAGE_CHOICE_AUTO);
  });

  it("opens the design picker and sends nothing yet when the user wants to pick the design", () => {
    const { controls, delivered, current } = controlsFor({});
    approvePlan(controls, { design: "manual", images: IMAGE_CHOICE_AUTO });
    expect(current()?.status).toBe("choosing-theme");
    expect(delivered).toHaveLength(0);
  });

  it("keeps the photo choice through the design picker", () => {
    const { controls, delivered } = controlsFor({});
    approvePlan(controls, { design: "manual", images: IMAGE_CHOICE_MANUAL });
    chooseTheme(controls, { id: "t1" } as unknown as ThemeOption);
    expect(delivered[0]?.imageChoice).toBe(IMAGE_CHOICE_MANUAL);
    expect(delivered[0]?.theme).toBeDefined();
  });
});

describe("plan approval from the dock", () => {
  it("picks the design only when that option is selected", () => {
    const approve = { selectedOptionIndexes: [0], isOtherSelected: false, otherText: "" };
    const pickDesign = { ...approve, selectedOptionIndexes: [PLAN_PICK_DESIGN_INDEX] };
    expect(planApprovalFrom(approve, IMAGE_CHOICE_AUTO).design).toBe("auto");
    expect(planApprovalFrom(pickDesign, IMAGE_CHOICE_AUTO).design).toBe("manual");
    expect(planApprovalFrom(undefined, IMAGE_CHOICE_AUTO).design).toBe("auto");
  });

  it("defaults photos to auto and switches with the toggle", () => {
    expect(INITIAL_INTAKE_DOCK_STATE.imageChoice).toBe(IMAGE_CHOICE_AUTO);
    const next = intakeDockReducer(INITIAL_INTAKE_DOCK_STATE, { type: "set-image-choice", imageChoice: IMAGE_CHOICE_MANUAL });
    expect(next.imageChoice).toBe(IMAGE_CHOICE_MANUAL);
  });

  it("only offers the photo toggle when the plan has photos", () => {
    const noPhotos = { blueprintId: "b", pages: [{ route: "/", sections: [{ name: "Hero" }] }], features: [] };
    const withPhoto = { blueprintId: "b", pages: [{ route: "/", sections: [{ name: "Hero", image: { query: "bread" } }] }], features: [] };
    expect(summarizePlan(noPhotos as unknown as PlanPreview).imageCount).toBe(0);
    expect(summarizePlan(withPhoto as unknown as PlanPreview).imageCount).toBe(1);
  });
});

function request(id: string, blueprintId: string, slotStatus: string): AssetRequestResponse {
  return {
    id,
    sessionId: "s1",
    blueprintId,
    status: "PENDING",
    createdAt: "2026-10-27T00:00:00.000Z",
    slots: [{ id: `${id}-hero`, status: slotStatus }],
  } as unknown as AssetRequestResponse;
}

describe("auto image requests", () => {
  it("collects blueprints whose approval said decide for me", () => {
    const ids = autoImageBlueprintIds([
      { data: { blueprintId: "bp-1", imageChoice: "auto" } },
      { data: { blueprintId: "bp-2" } },
      { data: null },
    ]);
    expect([...ids]).toEqual(["bp-1"]);
  });

  it("auto-fills those requests and keeps the rest, and any failed slot, in the dock", () => {
    const { auto, manual } = splitAutoImageRequests(
      [request("a", "bp-1", "PENDING"), request("b", "bp-2", "PENDING"), request("c", "bp-1", "FAILED")],
      new Set(["bp-1"]),
    );
    expect(auto.map((item) => item.id)).toEqual(["a"]);
    expect(manual.map((item) => item.id)).toEqual(["b", "c"]);
  });
});
