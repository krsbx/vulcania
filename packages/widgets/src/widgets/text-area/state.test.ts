import { beforeEach, describe, expect, test } from "bun:test";
import {
  deleteEditingState,
  editingStateOf,
  ensureLayout,
  peekEditingState,
  resetTextAreaEditingStates,
  writeEditingState,
} from "./state.ts";

describe("text-area/state", () => {
  beforeEach(() => {
    resetTextAreaEditingStates();
  });

  test("editingStateOf adopts changed controlled value and resets caret to end", () => {
    writeEditingState(2, {
      value: "first\nsecond",
      caret: 2,
      anchor: 0,
      scrollY: 16,
      goalColumn: 12,
    });
    const adopted = editingStateOf(2, { value: "new" });
    expect(adopted.value).toBe("new");
    expect(adopted.caret).toBe(3);
    expect(adopted.scrollY).toBe(0);
  });

  test("peekEditingState does not reconcile or store", () => {
    expect(peekEditingState(5, { defaultValue: "seed" }).value).toBe("seed");
    writeEditingState(5, {
      value: "live",
      caret: 4,
      anchor: 4,
      scrollY: 0,
      goalColumn: null,
    });
    expect(peekEditingState(5, { value: "stale" }).value).toBe("live");

    deleteEditingState(5);
    expect(peekEditingState(5, { value: "after" }).value).toBe("after");
  });

  test("ensureLayout caches by value, maxWidth, and measure probe", () => {
    const state = {
      value: "hello world",
      caret: 0,
      anchor: 0,
      scrollY: 0,
      goalColumn: null,
    };
    const m1 = (text: string): number => text.length * 8;
    const m2 = (text: string): number => text.length * 12;

    const first = ensureLayout(1, state, 200, m1);
    const cached = ensureLayout(1, state, 200, m1);
    expect(cached).toBe(first);

    const narrower = ensureLayout(1, state, 60, m1);
    expect(narrower).not.toBe(first);

    const newFont = ensureLayout(1, state, 60, m2);
    expect(newFont).not.toBe(narrower);
  });
});
