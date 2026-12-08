import { describe, expect, test } from "bun:test";
import { parseWav, WavChunkReader } from "../src/index.ts";
import { buildWav, type BuildWavOptions } from "./helpers.ts";

/** Collect every onData slice through the walker as copies. */
function collect(
  bytes: Uint8Array,
  feed: (chunk: Uint8Array) => Uint8Array[]
): Uint8Array {
  const collected: Uint8Array[] = [];

  const reader = new WavChunkReader({
    onFormat: () => {},
    onData: (chunk) => {
      collected.push(chunk);
    },
  });

  for (const piece of feed(bytes)) reader.push(piece);
  reader.finish();

  const total = collected.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const piece of collected) {
    out.set(piece, offset);
    offset += piece.length;
  }

  return out;
}

/** Split a buffer into n-byte pieces (the feed strategies under test). */
function split(bytes: Uint8Array, size: number): Uint8Array[] {
  const pieces: Uint8Array[] = [];
  for (let i = 0; i < bytes.length; i += size) {
    pieces.push(bytes.subarray(i, i + size));
  }
  return pieces;
}

const OPTIONS: BuildWavOptions = {
  listChunk: true,
  extensible: true,
  channels: 2,
  frames: 100,
};

describe("WavChunkReader streaming", () => {
  test("byte-by-byte feeding matches parseWav exactly", () => {
    const bytes = buildWav(OPTIONS);
    const whole = parseWav(bytes);

    const streamed = collect(bytes, (b) => split(b, 1));

    expect(streamed.byteLength).toBe(whole.data.byteLength);
    expect([...streamed]).toEqual([...whole.data]);
  });

  test("multi-KB chunks (headers straddling boundaries) match too", () => {
    const bytes = buildWav(OPTIONS);
    const whole = parseWav(bytes);

    const streamed = collect(bytes, (b) => split(b, 1024));

    expect([...streamed]).toEqual([...whole.data]);
  });

  test("odd chunk sizes land exactly (5-byte pieces over a padded LIST)", () => {
    const bytes = buildWav({ ...OPTIONS, listChunk: true });
    const whole = parseWav(bytes);

    const streamed = collect(bytes, (b) => split(b, 5));

    expect([...streamed]).toEqual([...whole.data]);
  });

  test("truncated stream throws at finish", () => {
    const bytes = buildWav(OPTIONS);
    const reader = new WavChunkReader({ onFormat: () => {}, onData: () => {} });

    reader.push(split(bytes, 64)[0]!); // header + part of fmt, no data
    expect(() => reader.finish()).toThrow(/Truncated/);
  });
});
