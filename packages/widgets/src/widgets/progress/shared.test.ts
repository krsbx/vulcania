import { Palette } from "@vulcania/core";
import { ProgressType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { resolveProgressType, sharedProgressProps } from "./shared.ts";

describe("progress/shared", () => {
  test("resolveProgressType chooses Determinate when value is defined", () => {
    expect(resolveProgressType({ value: 0 })).toBe(ProgressType.Determinate);
    expect(resolveProgressType({})).toBe(ProgressType.Indeterminate);
    expect(resolveProgressType({ type: ProgressType.Determinate })).toBe(
      ProgressType.Determinate
    );
  });

  test("sharedProgressProps merges default accent fillStyle with overrides", () => {
    const props = sharedProgressProps({
      value: 25,
      min: 0,
      max: 100,
      label: "25%",
      fillStyle: { opacity: 0.7 },
    });

    expect(props.value).toBe(25);
    expect(props.label).toBe("25%");
    expect(props.fillStyle?.backgroundColor).toBe(Palette.accent);
    expect(props.fillStyle?.opacity).toBe(0.7);
  });
});
