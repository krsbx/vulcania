import { describe, expect, test } from "bun:test";
import { STATES_NONE } from "./states.ts";

describe("STATES_NONE", () => {
  test("has all interaction flags set to false", () => {
    expect(STATES_NONE).toEqual({
      hovered: false,
      focused: false,
      pressed: false,
      checked: false,
      disabled: false,
    });
  });
});
