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

/** Walk phases of the RIFF chunk reader (see wav.ts's WavChunkReader). */
export const WavPhase = {
  /** The 12-byte RIFF/WAVE file header. */
  Riff: "riff",
  /** An 8-byte chunk header (id + size). */
  Header: "header",
  /** A chunk payload. */
  Body: "body",
  /** The pad byte after an odd-size chunk payload. */
  Pad: "pad",
} as const;

export type WavPhase = (typeof WavPhase)[keyof typeof WavPhase];

/** The RIFF chunk ids the walker routes on — values are the literal ids. */
export const WavChunkKind = {
  Fmt: "fmt ",
  Data: "data",
  /** Anything else (LIST, fact, JUNK, …) — payload skipped. */
  Skip: "skip",
} as const;

export type WavChunkKind = (typeof WavChunkKind)[keyof typeof WavChunkKind];
