import { describe, expect, test } from "bun:test";
import { VideoFit } from "./enums.ts";
import { computeFitRect } from "./fit.ts";

describe("computeFitRect", () => {
  test("contain letterboxes wide video in square box", () => {
    const r = computeFitRect({
      boxX: 10,
      boxY: 20,
      boxWidth: 200,
      boxHeight: 200,
      videoWidth: 1600,
      videoHeight: 800,
      fit: VideoFit.Contain,
    });
    expect(r).toEqual({ x: 10, y: 70, w: 200, h: 100 });
  });

  test("contain pillarboxes tall video in wide box", () => {
    const r = computeFitRect({
      boxX: 0,
      boxY: 0,
      boxWidth: 400,
      boxHeight: 200,
      videoWidth: 100,
      videoHeight: 200,
      fit: VideoFit.Contain,
    });
    expect(r).toEqual({ x: 150, y: 0, w: 100, h: 200 });
  });

  test("cover crops wide video to fill square box", () => {
    const r = computeFitRect({
      boxX: 0,
      boxY: 0,
      boxWidth: 200,
      boxHeight: 200,
      videoWidth: 1600,
      videoHeight: 800,
      fit: VideoFit.Cover,
    });
    expect(r).toEqual({ x: -100, y: 0, w: 400, h: 200 });
  });

  test("cover crops tall video to fill wide box", () => {
    const r = computeFitRect({
      boxX: 0,
      boxY: 0,
      boxWidth: 400,
      boxHeight: 200,
      videoWidth: 100,
      videoHeight: 200,
      fit: VideoFit.Cover,
    });
    expect(r).toEqual({ x: 0, y: -300, w: 400, h: 800 });
  });

  test("fill stretches to exact box rect", () => {
    const r = computeFitRect({
      boxX: 5,
      boxY: 6,
      boxWidth: 300,
      boxHeight: 150,
      videoWidth: 100,
      videoHeight: 100,
      fit: VideoFit.Fill,
    });
    expect(r).toEqual({ x: 5, y: 6, w: 300, h: 150 });
  });
});
