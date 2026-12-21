import { expect, test } from "bun:test";
import { runShowcase, SHOWCASES } from "../src/showcase";

for (const example of SHOWCASES) {
  test(example.id, async () => {
    const { checks } = await runShowcase(example, new AbortController().signal);
    expect(Object.entries(checks).filter(([, passed]) => !passed)).toEqual([]);
  });
}

test("a cancelled agent cannot earn a passing grade", async () => {
  const trial = await runShowcase(SHOWCASES[0], AbortSignal.abort());
  expect(trial.stop).toBe("cancelled");
  expect(trial.passed).toBe(false);
});
