import { describe, expect, test } from "bun:test";
import { AudioFormat } from "./enums.ts";
import { bytesPerFrame, readAudioSpec, writeAudioSpec } from "./spec.ts";
import type { AudioSpec } from "./types.ts";

describe("spec", () => {
  test("writeAudioSpec serializes format, channels, freq as 12 little-endian bytes", () => {
    const spec: AudioSpec = {
      format: AudioFormat.F32,
      channels: 2,
      freq: 48000,
    };

    const bytes = writeAudioSpec(spec);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBe(12);

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(view.getInt32(0, true)).toBe(AudioFormat.F32);
    expect(view.getInt32(4, true)).toBe(2);
    expect(view.getInt32(8, true)).toBe(48000);
  });

  test("readAudioSpec round-trips writeAudioSpec output and respects byteOffset", () => {
    const spec: AudioSpec = {
      format: AudioFormat.S16,
      channels: 1,
      freq: 44100,
    };

    const serialized = writeAudioSpec(spec);
    expect(readAudioSpec(serialized)).toEqual(spec);

    const padded = new Uint8Array(20);
    padded.set(serialized, 4);
    const sliceView = new Uint8Array(padded.buffer, 4, 12);
    expect(readAudioSpec(sliceView)).toEqual(spec);
  });

  test("bytesPerFrame computes interleaved frame byte width for each AudioFormat", () => {
    expect(
      bytesPerFrame({ format: AudioFormat.F32, channels: 2, freq: 48000 })
    ).toBe(8);
    expect(
      bytesPerFrame({ format: AudioFormat.S32, channels: 3, freq: 48000 })
    ).toBe(12);
    expect(
      bytesPerFrame({ format: AudioFormat.S16, channels: 2, freq: 44100 })
    ).toBe(4);
    expect(
      bytesPerFrame({ format: AudioFormat.U8, channels: 1, freq: 22050 })
    ).toBe(1);
  });

  test("bytesPerFrame falls back to 4 bytes per sample for unknown format", () => {
    const unknownFormat = 999999 as AudioFormat;
    expect(
      bytesPerFrame({ format: unknownFormat, channels: 2, freq: 48000 })
    ).toBe(8);
  });
});
