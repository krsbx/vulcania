import { AudioFormat as GeneratedAudioFormat } from "@vulcania/bindings";

/**
 * Sample formats the player accepts — `SDL_AudioFormat` values,
 * little-endian. BE variants are not exposed: every target platform
 * (x64/arm64 on the three OSes) is little-endian and WAV's canonical
 * encodings are LE.
 */
export const AudioFormat = {
  /** 32-bit float — SDL's native sample format, the default. */
  F32: GeneratedAudioFormat.SDL_AUDIO_F32LE, // 33056
  /** 16-bit signed int. */
  S16: GeneratedAudioFormat.SDL_AUDIO_S16LE, // 32784
  /** 32-bit signed int. */
  S32: GeneratedAudioFormat.SDL_AUDIO_S32LE, // 32800
  /** 8-bit unsigned. */
  U8: GeneratedAudioFormat.SDL_AUDIO_U8, // 8
} as const;

export type AudioFormat = (typeof AudioFormat)[keyof typeof AudioFormat];

export const DEFAULT_SAMPLE_RATE = 48000;
export const DEFAULT_CHANNELS = 2;
export const DEFAULT_FORMAT: AudioFormat = AudioFormat.F32;

/**
 * SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK (SDL_audio.h:385) — a #define, not a
 * scanned constant, so `SdlDefines` doesn't carry it and it lives here
 * verbatim.
 */
export const DEFAULT_PLAYBACK_DEVICE = 0xffffffff;
