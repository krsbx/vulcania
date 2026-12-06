import { describe, expect, test } from "bun:test";
import {
  AudioFormat,
  bytesPerFrame,
  generateTone,
  readAudioSpec,
  writeAudioSpec,
} from "../src/index.ts";

describe("writeAudioSpec / readAudioSpec", () => {
  test("serializes the 12-byte SDL_AudioSpec layout", () => {
    const buffer = writeAudioSpec({
      format: AudioFormat.F32,
      channels: 2,
      freq: 48000,
    });

    expect(buffer.byteLength).toBe(12);
    const view = new DataView(
      buffer.buffer,
      buffer.byteOffset,
      buffer.byteLength
    );
    expect(view.getInt32(0, true)).toBe(33056); // SDL_AUDIO_F32LE
    expect(view.getInt32(4, true)).toBe(2);
    expect(view.getInt32(8, true)).toBe(48000);
  });

  test("round-trips every format", () => {
    for (const format of [
      AudioFormat.F32,
      AudioFormat.S16,
      AudioFormat.S32,
      AudioFormat.U8,
    ]) {
      const spec = { format, channels: 2, freq: 44100 };
      expect(readAudioSpec(writeAudioSpec(spec))).toEqual(spec);
    }
  });
});

describe("bytesPerFrame", () => {
  test("channel count × sample width", () => {
    expect(
      bytesPerFrame({ format: AudioFormat.F32, channels: 2, freq: 48000 })
    ).toBe(8);
    expect(
      bytesPerFrame({ format: AudioFormat.S16, channels: 1, freq: 48000 })
    ).toBe(2);
    expect(
      bytesPerFrame({ format: AudioFormat.U8, channels: 6, freq: 48000 })
    ).toBe(6);
    expect(
      bytesPerFrame({ format: AudioFormat.S32, channels: 2, freq: 48000 })
    ).toBe(8);
  });
});

describe("generateTone", () => {
  test("f32 length = frames × channels × 4 bytes", () => {
    const tone = generateTone({ frequency: 440, durationMs: 100 });

    // ceil(48000 × 0.1) = 4800 frames × 2 channels × 4 bytes.
    expect(tone.byteLength).toBe(4800 * 2 * 4);
  });

  test("s16 uses 2 bytes per sample", () => {
    const tone = generateTone({
      frequency: 440,
      durationMs: 100,
      format: AudioFormat.S16,
      channels: 1,
    });

    expect(tone.byteLength).toBe(4800 * 1 * 2);
  });

  test("starts at zero amplitude and stays within the gain", () => {
    const view = new DataView(
      generateTone({ frequency: 440, durationMs: 100, gain: 0.5 }).buffer
    );

    expect(view.getFloat32(0, true)).toBe(0);

    let peak = 0;
    for (let i = 0; i < view.byteLength; i += 4) {
      peak = Math.max(peak, Math.abs(view.getFloat32(i, true)));
    }
    expect(peak).toBeLessThanOrEqual(0.5 + 1e-6);
    expect(peak).toBeGreaterThan(0.4); // it's an actual wave, not silence
  });

  test("u8 samples straddle the 128 center", () => {
    const tone = generateTone({
      frequency: 440,
      durationMs: 50,
      format: AudioFormat.U8,
      channels: 1,
      gain: 1,
    });

    expect(Math.min(...tone)).toBeLessThan(128);
    expect(Math.max(...tone)).toBeGreaterThan(128);
  });
});
