import type { AudioSpec, WavData } from "../types.ts";
import { WavChunkReader } from "./reader.ts";

/** Parse a whole WAV buffer — small clips and test fixtures. */
export function parseWav(bytes: Uint8Array): WavData {
  const chunks: Uint8Array[] = [];
  let spec: AudioSpec | undefined;

  const reader = new WavChunkReader({
    onFormat: (resolved) => {
      spec = resolved;
    },
    onData: (chunk) => {
      chunks.push(chunk);
    },
  });

  reader.push(bytes);
  reader.finish();

  if (spec === undefined) {
    throw new Error("WAV produced no fmt chunk");
  }

  const total = chunks.reduce((n, chunk) => n + chunk.length, 0);
  const data = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }

  return { data, spec };
}
