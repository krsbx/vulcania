import { beforeEach, describe, expect, test } from "bun:test";
import {
  deleteEditingState,
  editingStateOf,
  peekEditingState,
  resetTextInputEditingStates,
  textInputClipboard,
  writeEditingState,
} from "./state.ts";

describe("text-input/state", () => {
  beforeEach(() => {
    resetTextInputEditingStates();
  });

  test("editingStateOf adopts changed controlled value and clamps caret/anchor", () => {
    writeEditingState(1, {
      value: "hello world",
      caret: 11,
      anchor: 8,
      scrollX: 4,
    });
    const adopted = editingStateOf(1, { value: "hi" });

    expect(adopted).toEqual({ value: "hi", caret: 2, anchor: 2, scrollX: 4 });
  });

  test("peekEditingState reads without storing or reconciling", () => {
    expect(peekEditingState(9, { defaultValue: "abc" }).value).toBe("abc");

    writeEditingState(9, { value: "typed", caret: 5, anchor: 5, scrollX: 0 });
    expect(peekEditingState(9, { value: "stale" }).value).toBe("typed");

    deleteEditingState(9);
    expect(peekEditingState(9, { value: "fresh" }).value).toBe("fresh");
  });

  test("clipboard seam defaults are safe no-ops and support override/restore", async () => {
    // Load a fresh module copy in case an earlier test mutated the shared seam.
    // @ts-expect-error -- query string busts Bun's module cache to inspect defaults
    const fresh = (await import("./state.ts?default-clipboard")) as typeof import("./state.ts");
    expect(fresh.textInputClipboard.get()).toBe("");
    expect(() => fresh.textInputClipboard.set("ignored")).not.toThrow();

    const prevGet = textInputClipboard.get;
    const prevSet = textInputClipboard.set;
    let stored = "";
    try {
      textInputClipboard.get = () => stored;
      textInputClipboard.set = (text: string) => {
        stored = text;
      };
      textInputClipboard.set("copied");
      expect(textInputClipboard.get()).toBe("copied");
    } finally {
      textInputClipboard.get = prevGet;
      textInputClipboard.set = prevSet;
    }
  });
});
