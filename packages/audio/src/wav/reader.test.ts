import { describe, expect, test } from "bun:test";
import { buildWav, WavEncoding } from "./test-helpers.ts";
import { AudioFormat } from "../enums.ts";
import type { AudioSpec } from "../types.ts";
import { WavChunkReader } from "./reader.ts";

function asciiBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

function makeChunk(id: string, payload: Uint8Array): Uint8Array {
  const pad = payload.length % 2 === 1 ? 1 : 0;
  const out = new Uint8Array(8 + payload.length + pad);
  out.set(asciiBytes(id), 0);
  new DataView(out.buffer).setUint32(4, payload.length, true);
  out.set(payload, 8);
  return out;
}

function makeRiff(chunks: Uint8Array[]): Uint8Array {
  const bodySize = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(12 + bodySize);
  out.set(asciiBytes("RIFF"), 0);
  new DataView(out.buffer).setUint32(4, 4 + bodySize, true);
  out.set(asciiBytes("WAVE"), 8);
  let offset = 12;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function runReader(
  bytes: Uint8Array,
  chunkSize = bytes.length
): { spec?: AudioSpec; data: Uint8Array } {
  let spec: AudioSpec | undefined;
  const dataChunks: Uint8Array[] = [];
  const reader = new WavChunkReader({
    onFormat: (s) => {
      spec = s;
    },
    onData: (chunk) => {
      dataChunks.push(chunk.slice());
    },
  });

  for (let i = 0; i < bytes.length; i += chunkSize) {
    reader.push(bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  reader.finish();

  const total = dataChunks.reduce((n, c) => n + c.length, 0);
  const data = new Uint8Array(total);
  let offset = 0;
  for (const c of dataChunks) {
    data.set(c, offset);
    offset += c.length;
  }
  return { spec, data };
}

describe("WavChunkReader", () => {
  test("parses byte-by-byte across RIFF, header, body, and pad boundaries", () => {
    const wav = buildWav({
      listChunk: true,
      frames: 6,
      channels: 2,
      sampleRate: 16000,
    });
    const { spec, data } = runReader(wav, 1);

    expect(spec).toEqual({
      format: AudioFormat.S16,
      channels: 2,
      freq: 16000,
    });
    expect(data.byteLength).toBe(6 * 2 * 2);
  });

  test("handles zero-length skipped and data chunks", () => {
    const fmtPayload = new Uint8Array(16);
    const fmtView = new DataView(fmtPayload.buffer);
    fmtView.setUint16(0, 1, true);
    fmtView.setUint16(2, 1, true);
    fmtView.setUint32(4, 48000, true);
    fmtView.setUint16(14, 16, true);

    const wav = makeRiff([
      makeChunk("JUNK", new Uint8Array(0)),
      makeChunk("fmt ", fmtPayload),
      makeChunk("data", new Uint8Array(0)),
    ]);

    const { spec, data } = runReader(wav, 3);
    expect(spec).toEqual({
      format: AudioFormat.S16,
      channels: 1,
      freq: 48000,
    });
    expect(data.byteLength).toBe(0);
  });

  test("throws when fmt chunk is smaller than 16 bytes", () => {
    const wav = makeRiff([
      makeChunk("fmt ", new Uint8Array(8)),
      makeChunk("data", new Uint8Array(4)),
    ]);
    expect(() => runReader(wav)).toThrow(/fmt chunk too small/);
  });

  test("throws when extensible fmt chunk is truncated", () => {
    const fmtPayload = new Uint8Array(24);
    new DataView(fmtPayload.buffer).setUint16(0, 0xfffe, true);
    const wav = makeRiff([
      makeChunk("fmt ", fmtPayload),
      makeChunk("data", new Uint8Array(4)),
    ]);
    expect(() => runReader(wav)).toThrow(/extensible fmt chunk truncated/);
  });

  test("throws for unsupported IEEE float bit depth", () => {
    const fmtPayload = new Uint8Array(16);
    const view = new DataView(fmtPayload.buffer);
    view.setUint16(0, 3, true);
    view.setUint16(2, 2, true);
    view.setUint32(4, 48000, true);
    view.setUint16(14, 64, true);
    const wav = makeRiff([
      makeChunk("fmt ", fmtPayload),
      makeChunk("data", new Uint8Array(8)),
    ]);
    expect(() => runReader(wav)).toThrow(/IEEE float 64-bit/);
  });

  test("throws for zero channels or zero sample rate", () => {
    const fmtZeroCh = new Uint8Array(16);
    const view1 = new DataView(fmtZeroCh.buffer);
    view1.setUint16(0, 1, true);
    view1.setUint16(2, 0, true);
    view1.setUint32(4, 48000, true);
    view1.setUint16(14, 16, true);
    expect(() =>
      runReader(
        makeRiff([
          makeChunk("fmt ", fmtZeroCh),
          makeChunk("data", new Uint8Array(2)),
        ])
      )
    ).toThrow(/zero channels/);

    const fmtZeroRate = new Uint8Array(16);
    const view2 = new DataView(fmtZeroRate.buffer);
    view2.setUint16(0, 1, true);
    view2.setUint16(2, 1, true);
    view2.setUint32(4, 0, true);
    view2.setUint16(14, 16, true);
    expect(() =>
      runReader(
        makeRiff([
          makeChunk("fmt ", fmtZeroRate),
          makeChunk("data", new Uint8Array(2)),
        ])
      )
    ).toThrow(/zero channels \(1\) or rate \(0\)/);
  });

  test("finish throws on missing fmt, missing data, or trailing leftover bytes", () => {
    const noFmt = makeRiff([makeChunk("JUNK", new Uint8Array(2))]);
    expect(() => runReader(noFmt)).toThrow(/no fmt chunk/);

    const fmtPayload = new Uint8Array(16);
    const view = new DataView(fmtPayload.buffer);
    view.setUint16(0, 1, true);
    view.setUint16(2, 1, true);
    view.setUint32(4, 48000, true);
    view.setUint16(14, 16, true);
    const noData = makeRiff([makeChunk("fmt ", fmtPayload)]);
    expect(() => runReader(noData)).toThrow(/no data chunk/);

    const truncated = buildWav({ encoding: WavEncoding.S16 }).subarray(0, 10);
    expect(() => runReader(truncated)).toThrow(/Truncated WAV/);
  });

  test("throws when data chunk arrives before fmt", () => {
    const wav = makeRiff([makeChunk("data", new Uint8Array(4))]);
    expect(() => runReader(wav)).toThrow(/data chunk before fmt/);
  });

  test("parses extensible fmt chunk", () => {
    const wav = buildWav({
      encoding: WavEncoding.F32,
      extensible: true,
      frames: 4,
      channels: 2,
      sampleRate: 48000,
    });
    const { spec, data } = runReader(wav);
    expect(spec).toEqual({
      format: AudioFormat.F32,
      channels: 2,
      freq: 48000,
    });
    expect(data.byteLength).toBe(4 * 2 * 4);
  });

  test("throws for unsupported PCM bit depth and compressed format tag", () => {
    const pcm24 = new Uint8Array(16);
    const v1 = new DataView(pcm24.buffer);
    v1.setUint16(0, 1, true);
    v1.setUint16(2, 1, true);
    v1.setUint32(4, 48000, true);
    v1.setUint16(14, 24, true);
    expect(() =>
      runReader(makeRiff([makeChunk("fmt ", pcm24), makeChunk("data", new Uint8Array(3))]))
    ).toThrow(/PCM 24-bit/);

    const adpcm = buildWav({ encoding: WavEncoding.Adpcm });
    expect(() => runReader(adpcm)).toThrow(/Unsupported WAV format tag/);
  });

  test("parses U8 and S32 encodings", () => {
    expect(runReader(buildWav({ encoding: WavEncoding.U8, frames: 2 })).spec?.format).toBe(
      AudioFormat.U8
    );
    expect(runReader(buildWav({ encoding: WavEncoding.S32, frames: 2 })).spec?.format).toBe(
      AudioFormat.S32
    );
  });

  test("exits push loop when phase makes no progress (defensive guard)", () => {
    const reader = new WavChunkReader({
      onFormat: () => {},
      onData: () => {},
    });
    (reader as unknown as { phase: string }).phase = "unknown";
    expect(() => reader.push(new Uint8Array([1, 2, 3]))).not.toThrow();
  });
});
