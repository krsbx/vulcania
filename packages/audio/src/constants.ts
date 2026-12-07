import { AudioFormat } from "./enums.ts";

export const DEFAULT_SAMPLE_RATE = 48000;
export const DEFAULT_CHANNELS = 2;
export const DEFAULT_FORMAT: AudioFormat = AudioFormat.F32;

/**
 * SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK (SDL_audio.h:385) — a #define, not a
 * scanned constant, so `SdlDefines` doesn't carry it and it lives here
 * verbatim.
 */
export const DEFAULT_PLAYBACK_DEVICE = 0xffffffff;
