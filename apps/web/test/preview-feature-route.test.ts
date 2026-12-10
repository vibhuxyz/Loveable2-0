import { describe, expect, it } from "bun:test";
import { previewUrlAt } from "../src/features/preview/lib/preview-view";
import { usePreviewNavStore } from "../src/stores/preview-nav-store";

describe("previewUrlAt", () => {
  it("opens a finished feature's page inside the preview", () => {
    expect(previewUrlAt("https://api.test/preview/tok/", "/settings")).toBe("https://api.test/preview/tok/settings");
  });

  it("keeps the preview root for the home page or no route", () => {
    expect(previewUrlAt("https://api.test/preview/tok", "/")).toBe("https://api.test/preview/tok");
    expect(previewUrlAt("https://api.test/preview/tok", null)).toBe("https://api.test/preview/tok");
    expect(previewUrlAt(null, "/settings")).toBeNull();
  });
});

describe("preview navigation store", () => {
  it("remembers the session and bumps the revision on every feature", () => {
    const start = usePreviewNavStore.getState().revision;
    usePreviewNavStore.getState().showRoute("s1", "/");
    usePreviewNavStore.getState().showRoute("s1", "/settings");
    expect(usePreviewNavStore.getState()).toMatchObject({ sessionId: "s1", route: "/settings", revision: start + 2 });
  });
});
