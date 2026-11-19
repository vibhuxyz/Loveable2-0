import { describe, expect, it } from "bun:test";
import { MAX_BUILD_ERRORS, MAX_ERROR_MESSAGE_CHARS, MAX_FALLBACK_BYTES } from "./constants";
import { buildFailureErrors, parseBuildErrors, shellFailureOutput } from "./index";
import { tailBytes } from "./tail-bytes";

const NEXT_TYPE_ERROR = [
  "   ▲ Next.js 16.3.1 (Turbopack)",
  "   Creating an optimized production build ...",
  "Failed to compile.",
  "",
  "./src/app/products/page.tsx:12:5",
  "Type error: Type 'Props' does not satisfy the constraint 'PageProps'.",
  "",
  "  10 | export default function Page({ params }: Props) {",
].join("\n");

describe("parseBuildErrors", () => {
  it("joins a file location with the error line that follows it", () => {
    expect(parseBuildErrors(NEXT_TYPE_ERROR)).toEqual([
      { file: "./src/app/products/page.tsx", line: 12, col: 5, message: "Type error: Type 'Props' does not satisfy the constraint 'PageProps'." },
    ]);
  });

  it("keeps plain error lines and ignores the banner", () => {
    expect(parseBuildErrors("Creating an optimized production build\nError: boom\nDone")).toEqual([{ message: "Error: boom" }]);
  });

  it("strips terminal colours", () => {
    expect(parseBuildErrors("\u001B[31mError: boom\u001B[39m")).toEqual([{ message: "Error: boom" }]);
  });

  it("caps the number of errors and the length of each message", () => {
    const many = Array.from({ length: MAX_BUILD_ERRORS + 10 }, (_, index) => `Error: failure ${index}`).join("\n");
    expect(parseBuildErrors(many)).toHaveLength(MAX_BUILD_ERRORS);
    const [long] = parseBuildErrors(`Error: ${"x".repeat(MAX_ERROR_MESSAGE_CHARS * 2)}`);
    expect(long?.message.length).toBe(MAX_ERROR_MESSAGE_CHARS + 1);
  });
});

describe("buildFailureErrors", () => {
  it("returns the parsed errors when there are any", () => {
    expect(buildFailureErrors(NEXT_TYPE_ERROR)).toHaveLength(1);
  });

  it("keeps the end of unparsable output, where the real failure is", () => {
    const output = `${"banner line\n".repeat(2_000)}the real cause`;
    const [only] = buildFailureErrors(output);
    expect(only?.message.endsWith("the real cause")).toBe(true);
    expect(Buffer.byteLength(only?.message ?? "", "utf8")).toBeLessThanOrEqual(MAX_FALLBACK_BYTES);
  });

  it("says so when the build printed nothing", () => {
    expect(buildFailureErrors("  \n")[0]?.message).toBe("build failed and printed no output");
  });
});

describe("tailBytes", () => {
  it("never splits a multi-byte character", () => {
    const tail = tailBytes("a€€€€", 7);
    expect(tail).toBe("€€");
    expect(Buffer.byteLength(tail, "utf8")).toBeLessThanOrEqual(7);
  });
});

describe("shellFailureOutput", () => {
  it("combines stdout and stderr of a failed command", () => {
    const failure = Object.assign(new Error("exit 1"), { stdout: Buffer.from("out"), stderr: Buffer.from("err") });
    expect(shellFailureOutput(failure)).toBe("out\nerr");
  });

  it("falls back to the error text for non-shell failures", () => {
    expect(shellFailureOutput(new Error("spawn failed"))).toBe("Error: spawn failed");
  });
});
