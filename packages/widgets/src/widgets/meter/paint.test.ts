import { MeterZone } from "@vulcania/core";
import { describe, expect, test } from "bun:test";
import { PaintOpKind, renderHeadless } from "../../harness.ts";
import { Meter } from "../meter.ts";
import { resolveMeterColor } from "./paint.ts";

describe("meter/paint", () => {
  test("resolveMeterColor covers optimum in low, medium, and high zones", () => {
    expect(resolveMeterColor({ value: 10, low: 30, high: 70, optimum: 10 })).toBe(
      MeterZone.Success
    );
    expect(resolveMeterColor({ value: 50, low: 30, high: 70, optimum: 10 })).toBe(
      MeterZone.Warning
    );
    expect(resolveMeterColor({ value: 90, low: 30, high: 70, optimum: 10 })).toBe(
      MeterZone.Error
    );

    expect(resolveMeterColor({ value: 90, low: 30, high: 70, optimum: 90 })).toBe(
      MeterZone.Success
    );
    expect(resolveMeterColor({ value: 50, low: 30, high: 70, optimum: 90 })).toBe(
      MeterZone.Warning
    );
    expect(resolveMeterColor({ value: 10, low: 30, high: 70, optimum: 90 })).toBe(
      MeterZone.Error
    );

    expect(resolveMeterColor({ value: 50, low: 30, high: 70, optimum: 50 })).toBe(
      MeterZone.Success
    );
    expect(resolveMeterColor({ value: 10, low: 30, high: 70, optimum: 50 })).toBe(
      MeterZone.Warning
    );
    expect(resolveMeterColor({ value: 90, low: 30, high: 70, optimum: 50 })).toBe(
      MeterZone.Warning
    );
  });

  test("paintMeter renders fill and explicit inline label", () => {
    const frame = renderHeadless(
      Meter({
        value: 75,
        min: 0,
        max: 100,
        label: "75%",
        style: { width: 100, height: 20 },
      }),
      { width: 120, height: 40 }
    );

    const textOp = frame.ops.find((op) => op.op === PaintOpKind.Text);
    expect(textOp).toBeDefined();
    if (textOp?.op === PaintOpKind.Text) {
      expect(textOp.text).toBe("75%");
    }
  });
});
