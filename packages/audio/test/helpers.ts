export const WavEncoding = {
  U8: "u8",
  S16: "s16",
  S32: "s32",
  F32: "f32",
  /** IMA ADPCM — the unsupported-codec error case. */
  Adpcm: "adpcm",
} as const;

export type WavEncoding = (typeof WavEncoding)[keyof typeof WavEncoding];

export interface BuildWavOptions {
  channels?: number;
  sampleRate?: number;
  frames?: number;
  /** Default "s16". "adpcm" (tag 2) is the unsupported-codec error case. */
  encoding?: WavEncoding;
  /** Wrap fmt as WAVE_FORMAT_EXTENSIBLE (40-byte fmt chunk). */
  extensible?: boolean;
  /** Sub-format tag for the extensible GUID (default = the encoding's tag). */
  subTag?: number;
  /** Insert an odd-size LIST chunk (with its pad byte) before data. */
  listChunk?: boolean;
  /** Override the emitted data length in bytes (truncation tests). */
  dataBytes?: number;
}

const TAG: Record<WavEncoding, number> = {
  u8: 1,
  s16: 1,
  s32: 1,
  f32: 3,
  adpcm: 2,
};

const BITS: Record<WavEncoding, number> = {
  u8: 8,
  s16: 16,
  s32: 32,
  f32: 32,
  adpcm: 4,
};

/**
 * Build a canonical WAV byte-for-byte — the fixture builder for the
 * parser tests (canonical PCM16, float, extensible, LIST padding,
 * truncation cases).
 */
export function buildWav(options: BuildWavOptions = {}): Uint8Array {
  const channels = options.channels ?? 2;
  const sampleRate = options.sampleRate ?? 8000;
  const frames = options.frames ?? 8;
  const encoding = options.encoding ?? "s16";
  const bits = BITS[encoding];
  const bytesPerSample = bits / 8;
  const dataBytes = options.dataBytes ?? frames * channels * bytesPerSample;

  const data = new Uint8Array(frames * channels * bytesPerSample);
  for (let i = 0; i < data.length; i++) data[i] = i % 251;

  const fmtSize = options.extensible ? 40 : 16;
  const fmt = new Uint8Array(fmtSize);
  const fmtView = new DataView(fmt.buffer);
  fmtView.setUint16(0, options.extensible ? 0xfffe : TAG[encoding], true);
  fmtView.setUint16(2, channels, true);
  fmtView.setUint32(4, sampleRate, true);
  fmtView.setUint32(8, sampleRate * channels * bytesPerSample, true);
  fmtView.setUint16(12, channels * bytesPerSample, true);
  fmtView.setUint16(14, bits, true);
  if (options.extensible) {
    fmtView.setUint16(16, 22, true); // cbSize
    fmtView.setUint16(18, bits, true); // valid bits
    fmtView.setUint32(20, 0x3, true); // channel mask (front L/R)
    fmtView.setUint16(24, options.subTag ?? TAG[encoding], true); // SubFormat GUID[0..1]
    // GUID remainder stays zeroed.
  }

  const listPayload = options.listChunk
    ? new Uint8Array([0x61, 0x62, 0x63])
    : null;

  const riffSize =
    4 +
    (8 + fmt.length) +
    (listPayload ? 8 + listPayload.length + 1 : 0) +
    8 +
    dataBytes;

  // When dataBytes exceeds the generated payload the FILE ends early —
  // the data chunk header still claims dataBytes (the truncation case).
  const actualDataBytes = Math.min(dataBytes, data.length);

  const total =
    12 +
    (8 + fmt.length) +
    (listPayload ? 8 + listPayload.length + 1 : 0) +
    8 +
    actualDataBytes;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let o = 0;

  const ascii = (text: string, at: number): void => {
    for (let i = 0; i < text.length; i++) out[at + i] = text.charCodeAt(i);
  };

  ascii("RIFF", o);
  view.setUint32(o + 4, riffSize, true);
  ascii("WAVE", o + 8);
  o += 12;

  ascii("fmt ", o);
  view.setUint32(o + 4, fmt.length, true);
  out.set(fmt, o + 8);
  o += 8 + fmt.length;

  if (listPayload) {
    ascii("LIST", o);
    view.setUint32(o + 4, listPayload.length, true);
    out.set(listPayload, o + 8);
    o += 8 + listPayload.length + 1; // odd size → one pad byte
  }

  ascii("data", o);
  view.setUint32(o + 4, dataBytes, true);
  out.set(data.subarray(0, actualDataBytes), o + 8);

  return out;
}
