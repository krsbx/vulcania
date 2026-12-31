import { describe, expect, test } from "bun:test";
import { CircularProgressDirection } from "@vulcania/layout";
import {
  DEFAULT_START_ANGLE,
  DEFAULT_SWEEP,
  HANDLE_SIZE,
  isOnBarHandle,
  isOnCircularHandle,
  pointerToAngleValue,
  pointerToValue,
  resolveGeometry,
} from "./geometry.ts";

describe("slider/geometry", () => {
  test("pointerToValue maps horizontal and vertical coordinates with clamping and step", () => {
    // length=116 => usable=100, handle center at start+8..start+108
    expect(
      pointerToValue({ coord: 0, start: 0, length: 116, min: 0, max: 100 })
    ).toBe(0);
    expect(
      pointerToValue({ coord: 58, start: 0, length: 116, min: 0, max: 100 })
    ).toBe(50);
    expect(
      pointerToValue({ coord: 200, start: 0, length: 116, min: 0, max: 100 })
    ).toBe(100);
    expect(
      pointerToValue({
        coord: 31,
        start: 0,
        length: 116,
        min: 0,
        max: 100,
        step: 10,
      })
    ).toBe(20);
    expect(
      pointerToValue({
        coord: 8,
        start: 0,
        length: 116,
        flip: true,
        min: 0,
        max: 100,
      })
    ).toBe(100);
  });

  test("resolveGeometry applies defaults and direction sign", () => {
    const node = { screenX: 10, screenY: 20, width: 100, height: 80 };
    expect(resolveGeometry({}, node)).toEqual({
      cx: 60,
      cy: 60,
      startAngle: DEFAULT_START_ANGLE,
      sweep: DEFAULT_SWEEP,
      direction: 1,
      min: 0,
      max: 100,
    });
    expect(
      resolveGeometry(
        {
          startAngle: 0,
          sweep: Math.PI,
          direction: CircularProgressDirection.CounterClockwise,
          min: 10,
          max: 50,
        },
        node
      )
    ).toEqual({
      cx: 60,
      cy: 60,
      startAngle: 0,
      sweep: Math.PI,
      direction: -1,
      min: 10,
      max: 50,
    });
  });

  test("pointerToAngleValue maps angles along sweep, handles zero sweep and step", () => {
    const base = {
      cx: 0,
      cy: 0,
      startAngle: 0,
      sweep: Math.PI,
      direction: 1 as const,
      min: 0,
      max: 100,
    };

    expect(
      pointerToAngleValue({ ...base, pointerX: 10, pointerY: 0 })
    ).toBeCloseTo(0);
    expect(
      pointerToAngleValue({ ...base, pointerX: 0, pointerY: 10 })
    ).toBeCloseTo(50);
    expect(
      pointerToAngleValue({ ...base, pointerX: -10, pointerY: 0 })
    ).toBeCloseTo(100);
    expect(
      pointerToAngleValue({ ...base, pointerX: 0, pointerY: -10 })
    ).toBeCloseTo(100);
    expect(
      pointerToAngleValue({ ...base, sweep: 0, pointerX: 0, pointerY: 10 })
    ).toBe(0);
    expect(
      pointerToAngleValue({ ...base, pointerX: 5, pointerY: 5, step: 10 })
    ).toBe(30);
  });

  test("isOnBarHandle checks horizontal and vertical handle squares", () => {
    const hNode = { screenX: 0, screenY: 0, width: 116, height: 24 };
    expect(
      isOnBarHandle({ x: 58, y: 12, node: hNode, ratio: 0.5, isVertical: false })
    ).toBe(true);
    expect(
      isOnBarHandle({ x: 10, y: 12, node: hNode, ratio: 0.5, isVertical: false })
    ).toBe(false);

    const vNode = { screenX: 0, screenY: 0, width: 24, height: 116 };
    // ratio=0 => handle at bottom (y=100..116)
    expect(
      isOnBarHandle({
        x: 12,
        y: 116 - HANDLE_SIZE / 2,
        node: vNode,
        ratio: 0,
        isVertical: true,
      })
    ).toBe(true);
    expect(
      isOnBarHandle({ x: 12, y: 10, node: vNode, ratio: 0, isVertical: true })
    ).toBe(false);
  });

  test("isOnCircularHandle checks distance from ring handle center", () => {
    const geo = {
      cx: 50,
      cy: 50,
      startAngle: 0,
      sweep: Math.PI * 2,
      direction: 1 as const,
      min: 0,
      max: 100,
    };
    // size=100 => radius=50, thickness=0.2 => inner=40 => midRadius=45
    // value=0 => angle=0 => handle center (95, 50)
    expect(
      isOnCircularHandle({ x: 95, y: 50, geo, value: 0, size: 100, thickness: 0.2 })
    ).toBe(true);
    expect(
      isOnCircularHandle({
        x: 95 + HANDLE_SIZE / 2 + 1,
        y: 50,
        geo,
        value: 0,
        size: 100,
        thickness: 0.2,
      })
    ).toBe(false);
  });
});
