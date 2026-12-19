import { describe, expect, test } from "bun:test";
import { buildVersionGroups, supersededRanges, withoutSupersededRows } from "../src/message-versions";

const prompt = (seq: number, versionOf?: number) => ({ seq, role: "user", type: "text", data: versionOf === undefined ? {} : { versionOf } });
const reply = (seq: number) => ({ seq, role: "assistant", type: "text", data: null });

describe("message versions", () => {
  const rows = [prompt(0), reply(1), reply(2), prompt(3, 0), reply(4), prompt(5, 0), reply(6)];

  test("groups the original and its edits under the root seq", () => {
    expect(buildVersionGroups(rows)).toEqual([{ rootSeq: 0, versionSeqs: [0, 3, 5] }]);
  });

  test("hides every version except the latest by default", () => {
    expect(supersededRanges(rows, new Map())).toEqual([{ fromSeq: 0, toSeq: 2 }, { fromSeq: 3, toSeq: 4 }]);
    expect(withoutSupersededRows(rows).map((row) => row.seq)).toEqual([5, 6]);
  });

  test("shows the selected version when one is chosen", () => {
    expect(withoutSupersededRows(rows).length).toBe(2);
    expect(supersededRanges(rows, new Map([[0, 3]]))).toEqual([{ fromSeq: 0, toSeq: 2 }, { fromSeq: 5, toSeq: 6 }]);
  });

  test("leaves unversioned turns alone", () => {
    const plain = [prompt(0), reply(1), prompt(2), reply(3)];
    expect(withoutSupersededRows(plain)).toEqual(plain);
  });
});
