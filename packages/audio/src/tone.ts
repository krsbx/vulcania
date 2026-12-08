import {
  DEFAULT_CHANNELS,
  DEFAULT_FORMAT,
  DEFAULT_SAMPLE_RATE,
} from "./constants.ts";
import { AudioFormat } from "./enums.ts";

export interface GenerateToneOptions {
  /** Tone frequency in Hz. */
  frequency: number;
  /** Length in milliseconds. */
  durationMs: number;
  /** Default 48000. */
  sampleRate?: number;
  /** Interleaved channels. Default 2. */
  channels?: number;
  /** Default {@link AudioFormat.F32}. */
  format?: AudioFormat;
  /** Peak amplitude 0..1. Default 0.4. */
  gain?: number;
}

/**
 * Generate a sine tone as interleaved PCM — the package's no-asset
 * primitive (examples, tests, UI feedback sounds).
 */
export function generateTone(options: GenerateToneOptions): Uint8Array {
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const channels = options.channels ?? DEFAULT_CHANNELS;
  const format = options.format ?? DEFAULT_FORMAT;
  const gain = Math.min(1, Math.max(0, options.gain ?? 0.4));

  const frames = Math.ceil((sampleRate * options.durationMs) / 1000);
  const widths: Record<AudioFormat, number> = {
    [AudioFormat.F32]: 4,
    [AudioFormat.S16]: 2,
    [AudioFormat.S32]: 4,
    [AudioFormat.U8]: 1,
  };
  const width = widths[format]!;

  const data = new Uint8Array(frames * channels * width);
  const view = new DataView(data.buffer);

  const write = (index: number, sample: number): void => {
    switch (format) {
      case AudioFormat.F32:
        view.setFloat32(index, sample * gain, true);
        break;
      case AudioFormat.S16:
        view.setInt16(index, Math.round(sample * gain * 32767), true);
        break;
      case AudioFormat.S32:
        view.setInt32(index, Math.round(sample * gain * 2147483647), true);
        break;
      case AudioFormat.U8:
        view.setUint8(index, 128 + Math.round(sample * gain * 127));
        break;
    }
  };

  let byteIndex = 0;

  for (let frame = 0; frame < frames; frame++) {
    const sample = Math.sin(
      (2 * Math.PI * options.frequency * frame) / sampleRate
    );

    for (let channel = 0; channel < channels; channel++) {
      write(byteIndex, sample);
      byteIndex += width;
    }
  }

  return data;
}
