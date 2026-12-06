import { describe, expect, test } from "bun:test";
import { AudioFormat, parseWav } from "../src/index.ts";
import { WavEncoding } from "./helpers.ts";
import { buildWav } from "./helpers.ts";

describe("parseWav", () => {
  test("canonical PCM16 WAV → spec + exact data bytes", () => {
    const bytes = buildWav({ channels: 2, sampleRate: 8000, frames: 8 });
    const { data, spec } = parseWav(bytes);

    expect(spec).toEqual({
      format: AudioFormat.S16,
      channels: 2,
      freq: 8000,
    });
    // 8 frames × 2 channels × 2 bytes.
    expect(data.byteLength).toBe(32);
    expect(data[0]).toBe(0);
    expect(data[1]).toBe(1);
  });

  test("float WAV (tag 3) resolves to F32", () => {
    const { spec } = parseWav(
      buildWav({ encoding: WavEncoding.F32, channels: 1, frames: 4 })
    );

    expect(spec).toEqual({ format: AudioFormat.F32, channels: 1, freq: 8000 });
  });

  test("u8 and s32 WAVs resolve", () => {
    expect(parseWav(buildWav({ encoding: WavEncoding.U8 })).spec.format).toBe(
      AudioFormat.U8
    );
    expect(parseWav(buildWav({ encoding: WavEncoding.S32 })).spec.format).toBe(
      AudioFormat.S32
    );
  });

  test("extensible fmt resolves through the sub-format GUID", () => {
    const { spec } = parseWav(
      buildWav({ extensible: true, subTag: 1, encoding: WavEncoding.S16 })
    );

    expect(spec.format).toBe(AudioFormat.S16);
  });

  test("LIST chunk with odd size + pad byte is skipped", () => {
    const bytes = buildWav({ listChunk: true, frames: 4 });
    const { data, spec } = parseWav(bytes);

    expect(spec.freq).toBe(8000);
    // The data chunk's payload survived the skip intact.
    expect(data.byteLength).toBe(4 * 2 * 2);
    expect(data[0]).toBe(0);
  });

  test("non-WAV magic throws", () => {
    const bytes = buildWav();
    bytes[0] = 0x58; // "X"
    expect(() => parseWav(bytes)).toThrow(/Not a WAV/);
  });

  test("truncated data chunk throws", () => {
    // Header claims more data bytes than the file contains.
    const bytes = buildWav({ frames: 4, dataBytes: 4 * 2 * 2 * 100 });
    expect(() => parseWav(bytes)).toThrow(/Truncated/);
  });

  test("unsupported codec (ADPCM) throws with the tag", () => {
    expect(() => parseWav(buildWav({ encoding: WavEncoding.Adpcm }))).toThrow(
      /Unsupported WAV format tag: 2/
    );
  });

  test("24-bit PCM throws as unsupported", () => {
    const bytes = buildWav({
      encoding: WavEncoding.S16,
      extensible: true,
      subTag: 1,
    });
    // Hand-patch bits to 24 to hit the PCM-width guard.
    const view = new DataView(bytes.buffer);
    view.setUint16(14 + 20, 24, true); // bits inside the 40-byte fmt

    expect(() => parseWav(bytes)).toThrow(/PCM 24-bit/);
  });

  test("data before fmt throws", () => {
    // Minimal malformed buffer: data chunk first, fmt second.
    const malformed = new Uint8Array(60);
    const view = new DataView(malformed.buffer);
    const ascii = (text: string, at: number): void => {
      for (let i = 0; i < text.length; i++)
        malformed[at + i] = text.charCodeAt(i);
    };
    ascii("RIFF", 0);
    view.setUint32(4, 48, true);
    ascii("WAVE", 8);
    ascii("data", 12);
    view.setUint32(16, 4, true);
    ascii("fmt ", 24);
    view.setUint32(28, 16, true);

    expect(() => parseWav(malformed)).toThrow(/before fmt/);
  });
});
