import { describe, expect, test } from "bun:test";
import { WidgetType } from "./enums.ts";
import type { WidgetDescriptor } from "./style.ts";
import { recordTextLayout, takeTextLayout, wrapText } from "./text-wrap.ts";

const mono = (text: string): number => text.length * 10;

describe("text-wrap", () => {
  test("recordTextLayout stores and takeTextLayout consumes once", () => {
    const widget: WidgetDescriptor = {
      type: WidgetType.Label,
      props: { text: "hello" },
      children: [],
    };
    const layout = { lines: ["hello"], lineAdvance: 18 };

    expect(takeTextLayout(widget)).toBeNull();
    recordTextLayout(widget, layout);
    expect(takeTextLayout(widget)).toEqual(layout);
    expect(takeTextLayout(widget)).toBeNull();
  });

  test("wrapText handles empty string, non-positive maxWidth, and whitespace-only text", () => {
    expect(wrapText({ text: "", maxWidth: 100, measure: mono })).toEqual([]);
    expect(wrapText({ text: "hello world", maxWidth: 0, measure: mono })).toEqual([
      "hello world",
    ]);
    expect(wrapText({ text: "hello world", maxWidth: -5, measure: mono })).toEqual([
      "hello world",
    ]);
    expect(wrapText({ text: "   ", maxWidth: 50, measure: mono })).toEqual([
      "   ",
    ]);
  });

  test("wrapText greedily packs words within maxWidth", () => {
    const lines = wrapText({
      text: "one two three four",
      maxWidth: 80,
      measure: mono,
    });
    expect(lines).toEqual(["one two", "three", "four"]);
  });

  test("wrapText hard-breaks words wider than maxWidth and flushes prior line", () => {
    const lines = wrapText({
      text: "hi abcdefgh ok",
      maxWidth: 30,
      measure: mono,
    });
    expect(lines).toEqual(["hi", "abc", "def", "gh", "ok"]);
  });
});
