import { AudioFormat } from "./constant.ts";
import type { AudioSpec } from "./types.ts";

/** sizeof(SDL_AudioSpec): `{ int32 format; int32 channels; int32 freq; }`. */
const SPEC_BYTES = 12;

/**
 * Serialize an {@link AudioSpec} into caller memory shaped exactly like C
 * `SDL_AudioSpec` — three little-endian int32s (SDL_audio.h:405). Returned
 * as a Uint8Array view (the generated wrappers' narrowest accepted
 * ArrayBufferView) — this is the buffer every generated `*spec` parameter
 * expects.
 */
export function writeAudioSpec(spec: AudioSpec): Uint8Array {
  const buffer = new Uint8Array(SPEC_BYTES);
  const view = new DataView(
    buffer.buffer,
    buffer.byteOffset,
    buffer.byteLength
  );

  view.setInt32(0, spec.format, true);
  view.setInt32(4, spec.channels, true);
  view.setInt32(8, spec.freq, true);

  return buffer;
}

/** Read back a spec written by SDL or {@link writeAudioSpec}. */
export function readAudioSpec(buffer: ArrayBufferView): AudioSpec {
  const view = new DataView(
    buffer.buffer,
    buffer.byteOffset,
    buffer.byteLength
  );

  // The int32 is one of the SDL_AUDIO_* values AudioFormat carries.
  return {
    format: view.getInt32(0, true) as AudioFormat,
    channels: view.getInt32(4, true),
    freq: view.getInt32(8, true),
  };
}

/** Bytes of one interleaved sample-frame (all channels, one time step). */
export function bytesPerFrame(spec: AudioSpec): number {
  const widths: Record<AudioFormat, number> = {
    [AudioFormat.F32]: 4,
    [AudioFormat.S16]: 2,
    [AudioFormat.S32]: 4,
    [AudioFormat.U8]: 1,
  };

  return (widths[spec.format] ?? 4) * spec.channels;
}
