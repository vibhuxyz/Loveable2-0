import { describe, expect, it } from "bun:test";
import { ApiError, apiErrorCode, codeFromErrorBody } from "./api-error";

describe("api error codes", () => {
  it("reads the code from the shared error shape", () => {
    expect(codeFromErrorBody({ error: { code: "OUT_OF_CREDITS", message: "Out of credits" } })).toBe("OUT_OF_CREDITS");
  });

  it("returns nothing for a plain string error or an unknown body", () => {
    expect(codeFromErrorBody({ error: "unauthorized" })).toBeUndefined();
    expect(codeFromErrorBody(null)).toBeUndefined();
    expect(codeFromErrorBody({})).toBeUndefined();
  });

  it("exposes the code only from an ApiError, never from message text", () => {
    expect(apiErrorCode(new ApiError({ message: "x", status: 402, code: "OUT_OF_CREDITS" }))).toBe("OUT_OF_CREDITS");
    expect(apiErrorCode(new Error("Out of credits"))).toBeUndefined();
  });
});
