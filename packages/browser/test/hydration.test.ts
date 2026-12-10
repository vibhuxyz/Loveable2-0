import { describe, expect, it } from "bun:test";
import { isHydrationMismatch } from "../src/findings";

describe("isHydrationMismatch", () => {
  it("recognises dev and minified production hydration errors", () => {
    expect(isHydrationMismatch("Error: Hydration failed because the server rendered HTML didn't match the client.")).toBe(true);
    expect(isHydrationMismatch("Uncaught Error: Minified React error #418; visit https://react.dev/errors/418")).toBe(true);
    expect(isHydrationMismatch("https://react.dev/errors/425?args[]=")).toBe(true);
  });

  it("does not claim other React or network errors", () => {
    expect(isHydrationMismatch("Minified React error #310")).toBe(false);
    expect(isHydrationMismatch("Failed to load resource: 500")).toBe(false);
  });
});
