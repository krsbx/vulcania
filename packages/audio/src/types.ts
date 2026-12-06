import type { SdlSymbols } from "@vulcania/bindings";
import type { AudioFormat } from "./constant.ts";

/**
 * A requested or resolved audio format. `format` is one of the
 * {@link AudioFormat} enum values (an `SDL_AudioFormat`); `freq` is the
 * sample rate in Hz.
 */
export interface AudioSpec {
  format: AudioFormat;
  channels: number;
  freq: number;
}

export interface AudioPlayerOptions {
  /** Sample format the JS side pushes. Default {@link AudioFormat.F32}. */
  format?: AudioFormat;
  /** Interleaved channel count. Default 2 (stereo). */
  channels?: number;
  /** Sample rate in Hz. Default 48000. */
  sampleRate?: number;
  /**
   * A specific SDL_AudioDeviceID to open. Omitted (or
   * {@link DEFAULT_PLAYBACK_DEVICE}) = the system default playback
   * device.
   */
  device?: number;
}

/** A parsed WAV: the PCM data chunk copied into JS memory + its format. */
export interface WavData {
  /** The raw `data` chunk bytes, native to {@link WavData.spec}. */
  data: Uint8Array;
  spec: AudioSpec;
}

/** What one `streamWavInto` run moved — for logs and progress UIs. */
export interface StreamStats {
  /** Payload bytes read from the source (headers included). */
  bytesStreamed: number;
  /** PCM bytes handed to the player via `push`. */
  bytesPushed: number;
  /** `bytesPushed / bytesPerFrame / spec.freq` — content seconds. */
  durationSeconds: number;
}

/** The opaque SDL_AudioStream handle, derived from the generated surface. */
export type AudioStreamHandle = NonNullable<
  ReturnType<SdlSymbols["SDL_CreateAudioStream"]>
>;
