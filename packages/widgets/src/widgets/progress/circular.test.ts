import {
  CircularProgressDirection,
  PointerEvents,
  ProgressType,
  WidgetType,
} from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { CircularProgress } from "./circular.ts";

describe("CircularProgress", () => {
  test("applies size, thickness, startAngle, and type defaults", () => {
    const ring = CircularProgress({ size: 64, value: 50 });
    expect(ring.type).toBe(WidgetType.CircularProgress);
    expect(ring.style?.pointerEvents).toBe(PointerEvents.None);
    expect(ring.style?.width).toBe(64);
    expect(ring.style?.height).toBe(64);
    expect(ring.style?.borderRadius).toBe(32);
    expect(ring.props["type"]).toBe(ProgressType.Determinate);
    expect(ring.props["thickness"]).toBe(0.1);
    expect(ring.props["direction"]).toBe(CircularProgressDirection.Clockwise);

    const indet = CircularProgress({});
    expect(indet.props["type"]).toBe(ProgressType.Indeterminate);
    expect(indet.style?.width).toBe(48);
  });
});
