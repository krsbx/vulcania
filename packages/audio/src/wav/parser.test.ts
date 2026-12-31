import { describe, expect, spyOn, test } from "bun:test";
import { buildWav, WavEncoding } from "../../test/helpers.ts";
import { AudioFormat } from "../enums.ts";
import { parseWav } from "./parser.ts";
import { WavChunkReader } from "./reader.ts";

describe("parseWav edge cases", () => {
  test("preserves exact payload for F32 multi-channel fixture", () => {
    const wav = buildWav({
      encoding: WavEncoding.F32,
      channels: 2,
      sampleRate: 44100,
      frames: 16,
    });
    const parsed = parseWav(wav);

    expect(parsed.spec).toEqual({
      format: AudioFormat.F32,
      channels: 2,
      freq: 44100,
    });
    expect(parsed.data.byteLength).toBe(16 * 2 * 4);
    expect(parsed.data[0]).toBe(0);
    expect(parsed.data[parsed.data.length - 1]).toBe(127);
  });

  test("throws when input is empty", () => {
    expect(() => parseWav(new Uint8Array(0))).toThrow(/no fmt chunk/);
  });

  test("throws on malformed RIFF header with wrong WAVE marker", () => {
    const wav = buildWav();
    wav[8] = 0x41;
    expect(() => parseWav(wav)).toThrow(/Not a WAV/);
  });

  test("throws when reader finishes without emitting fmt", () => {
    const finishSpy = spyOn(
      WavChunkReader.prototype,
      "finish"
    ).mockImplementationOnce(() => {});
    try {
      expect(() => parseWav(new Uint8Array(0))).toThrow(
        "WAV produced no fmt chunk"
      );
    } finally {
      finishSpy.mockRestore();
    }
  });
});
