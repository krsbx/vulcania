import { describe, expect, test } from "bun:test";
import {
  CaretDirection,
  caretX,
  moveCaret,
  xToCaret,
} from "./core.ts";

const measure = (text: string): number => text.length * 10;

describe("text-input/core edge cases", () => {
  test("moveCaret returns state unchanged for unsupported vertical direction", () => {
    const state = { value: "abc", caret: 1, anchor: 1, scrollX: 0 };
    expect(moveCaret(state, CaretDirection.Up, false)).toBe(state);
    expect(moveCaret(state, CaretDirection.Down, false)).toBe(state);
  });

  test("caretX computes measured prefix width", () => {
    expect(caretX({ value: "hello", caret: 3, measure })).toBe(30);
  });

  test("xToCaret returns length when relX is past end of text", () => {
    expect(xToCaret({ value: "hi", relX: 999, measure })).toBe(2);
  });
});
