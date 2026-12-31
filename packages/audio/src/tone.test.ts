import { describe, expect, test } from "bun:test";
import { AudioFormat } from "./enums.ts";
import { generateTone } from "./tone.ts";

describe("generateTone", () => {
  test("defaults to 48kHz stereo F32 with 0.4 gain", () => {
    const pcm = generateTone({ frequency: 440, durationMs: 10 });
    expect(pcm.byteLength).toBe(480 * 2 * 4);

    const view = new DataView(pcm.buffer);
    expect(view.getFloat32(0, true)).toBeCloseTo(0, 6);
    expect(view.getFloat32(4, true)).toBeCloseTo(0, 6);

    let peak = 0;
    for (let i = 0; i < pcm.byteLength; i += 4) {
      peak = Math.max(peak, Math.abs(view.getFloat32(i, true)));
    }
    expect(peak).toBeGreaterThan(0.39);
    expect(peak).toBeLessThanOrEqual(0.40001);
  });

  test("generates quarter-wave peaks accurately for F32, S16, S32, and U8", () => {
    const f32 = generateTone({
      frequency: 1,
      durationMs: 1000,
      sampleRate: 4,
      channels: 1,
      format: AudioFormat.F32,
      gain: 0.5,
    });
    const f32View = new DataView(f32.buffer);
    expect(f32.byteLength).toBe(16);
    expect(f32View.getFloat32(0, true)).toBeCloseTo(0, 6);
    expect(f32View.getFloat32(4, true)).toBeCloseTo(0.5, 6);
    expect(f32View.getFloat32(8, true)).toBeCloseTo(0, 6);
    expect(f32View.getFloat32(12, true)).toBeCloseTo(-0.5, 6);

    const s16 = generateTone({
      frequency: 1,
      durationMs: 1000,
      sampleRate: 4,
      channels: 1,
      format: AudioFormat.S16,
      gain: 1,
    });
    const s16View = new DataView(s16.buffer);
    expect(s16.byteLength).toBe(8);
    expect(s16View.getInt16(0, true)).toBe(0);
    expect(s16View.getInt16(2, true)).toBe(32767);
    expect(s16View.getInt16(6, true)).toBe(-32767);

    const s32 = generateTone({
      frequency: 1,
      durationMs: 1000,
      sampleRate: 4,
      channels: 1,
      format: AudioFormat.S32,
      gain: 1,
    });
    const s32View = new DataView(s32.buffer);
    expect(s32.byteLength).toBe(16);
    expect(s32View.getInt32(0, true)).toBe(0);
    expect(s32View.getInt32(4, true)).toBe(2147483647);
    expect(s32View.getInt32(12, true)).toBe(-2147483647);

    const u8 = generateTone({
      frequency: 1,
      durationMs: 1000,
      sampleRate: 4,
      channels: 1,
      format: AudioFormat.U8,
      gain: 1,
    });
    expect(u8.byteLength).toBe(4);
    expect(u8[0]).toBe(128);
    expect(u8[1]).toBe(255);
    expect(u8[3]).toBe(1);
  });

  test("clamps gain into [0, 1]", () => {
    const silent = generateTone({
      frequency: 1,
      durationMs: 1000,
      sampleRate: 4,
      channels: 1,
      format: AudioFormat.S16,
      gain: -2,
    });
    expect(Array.from(silent)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);

    const loud = generateTone({
      frequency: 1,
      durationMs: 1000,
      sampleRate: 4,
      channels: 1,
      format: AudioFormat.S16,
      gain: 5,
    });
    const view = new DataView(loud.buffer);
    expect(view.getInt16(2, true)).toBe(32767);
    expect(view.getInt16(6, true)).toBe(-32767);
  });

  test("interleaves identical samples across channels and rounds frame count up", () => {
    const pcm = generateTone({
      frequency: 1000,
      durationMs: 1,
      sampleRate: 44100,
      channels: 3,
      format: AudioFormat.F32,
      gain: 0.5,
    });
    expect(pcm.byteLength).toBe(45 * 3 * 4);
    const view = new DataView(pcm.buffer);
    const left = view.getFloat32(12, true);
    const center = view.getFloat32(16, true);
    const right = view.getFloat32(20, true);
    expect(center).toBe(left);
    expect(right).toBe(left);
  });
});
