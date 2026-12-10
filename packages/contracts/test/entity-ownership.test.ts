import { describe, expect, it } from "bun:test";
import { isOwnedEntity } from "../src";

const USER = { name: "User", relations: ["Todo"] };
const TODO = { name: "Todo", relations: ["User"] };
const PRODUCT = { name: "Product", relations: ["Category"] };

describe("isOwnedEntity", () => {
  it("owns an entity that relates to the User entity", () => {
    expect(isOwnedEntity(TODO, [TODO, USER])).toBe(true);
  });

  it("never owns the User entity itself or an entity with no User relation", () => {
    expect(isOwnedEntity(USER, [TODO, USER])).toBe(false);
    expect(isOwnedEntity(PRODUCT, [PRODUCT, USER])).toBe(false);
  });

  it("does not own anything when the blueprint has no User entity", () => {
    expect(isOwnedEntity(TODO, [TODO])).toBe(false);
  });
});
