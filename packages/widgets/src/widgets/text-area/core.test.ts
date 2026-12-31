import { describe, expect, test } from "bun:test";
import { CaretDirection } from "../text-input/core.ts";
import {
  backspace,
  caretVisual,
  deleteForward,
  layoutLines,
  moveCaret,
  selectAll,
  selectedText,
  yToCaret,
} from "./core.ts";

const measure = (text: string): number => text.length * 8;

describe("text-area/core edge cases", () => {
  test("layoutLines with maxWidth <= 0 splits only on newlines", () => {
    const layout = layoutLines({
      value: "first line\nsecond",
      maxWidth: 0,
      measure,
    });
    expect(layout.visual).toEqual([
      { text: "first line", start: 0 },
      { text: "second", start: 11 },
    ]);
  });

  test("caretVisual falls back to {0, 0} for negative caret", () => {
    const layout = layoutLines({ value: "abc", maxWidth: 100, measure });
    expect(caretVisual(layout, -1)).toEqual({ index: 0, column: 0 });
  });

  test("backspace and deleteForward remove selection and no-op at edges", () => {
    const empty = {
      value: "hi",
      caret: 0,
      anchor: 0,
      scrollY: 0,
      goalColumn: null,
    };
    expect(backspace(empty)).toBe(empty);

    const atEnd = {
      value: "hi",
      caret: 2,
      anchor: 2,
      scrollY: 0,
      goalColumn: null,
    };
    expect(deleteForward(atEnd)).toBe(atEnd);

    const sel = {
      value: "hello",
      caret: 4,
      anchor: 1,
      scrollY: 0,
      goalColumn: null,
    };
    expect(backspace(sel).value).toBe("ho");
    expect(deleteForward(sel).value).toBe("ho");
    expect(selectedText(selectAll(empty))).toBe("hi");
  });

  test("moveCaret handles Home, End, and Up/Down edge clamping", () => {
    const layout = layoutLines({ value: "ab\ncd", maxWidth: 100, measure });
    const start = {
      value: "ab\ncd",
      caret: 1,
      anchor: 1,
      scrollY: 0,
      goalColumn: null,
    };

    expect(moveCaret(start, CaretDirection.Home, false, layout).caret).toBe(0);
    expect(moveCaret(start, CaretDirection.End, false, layout).caret).toBe(2);
    expect(moveCaret(start, CaretDirection.Up, false, layout).caret).toBe(0);

    const onLast = { ...start, caret: 4, anchor: 4 };
    expect(moveCaret(onLast, CaretDirection.Down, false, layout).caret).toBe(5);
    expect(
      moveCaret(onLast, "unknown" as CaretDirection, false, layout)
    ).toBe(onLast);
  });

  test("yToCaret returns line start when clicked on an empty line", () => {
    const layout = layoutLines({ value: "a\n\nb", maxWidth: 100, measure });
    expect(
      yToCaret({ layout, relY: 20, lineAdvance: 18, relX: 40, measure })
    ).toBe(2);
  });

  test("layoutLines hard-breaks words wider than maxWidth", () => {
    const layout = layoutLines({
      value: "abcdefg",
      maxWidth: 24,
      measure,
    });
    expect(layout.visual).toEqual([
      { text: "abc", start: 0 },
      { text: "def", start: 3 },
      { text: "g", start: 6 },
    ]);
  });

  test("deleteForward removes character after caret when selection collapsed", () => {
    const state = {
      value: "abcd",
      caret: 1,
      anchor: 1,
      scrollY: 0,
      goalColumn: null,
    };
    const next = deleteForward(state);
    expect(next.value).toBe("acd");
    expect(next.caret).toBe(1);
    expect(next.anchor).toBe(1);
  });

  test("moveCaret moves between visual lines and preserves goalColumn", () => {
    const layout = layoutLines({ value: "abcd\nef", maxWidth: 100, measure });
    const start = {
      value: "abcd\nef",
      caret: 3,
      anchor: 3,
      scrollY: 0,
      goalColumn: null,
    };
    const down = moveCaret(start, CaretDirection.Down, false, layout);
    expect(down.caret).toBe(7);
    expect(down.goalColumn).toBe(3);

    const up = moveCaret(down, CaretDirection.Up, false, layout);
    expect(up.caret).toBe(3);
    expect(up.goalColumn).toBe(3);
  });
});
