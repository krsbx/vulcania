import { describe, expect, test } from "bun:test";
import {
  DEFAULT_CHANNELS,
  DEFAULT_FORMAT,
  DEFAULT_PLAYBACK_DEVICE,
  DEFAULT_SAMPLE_RATE,
} from "./constants.ts";
import { AudioFormat } from "./enums.ts";

describe("audio constants", () => {
  test("default format parameters match SDL playback defaults", () => {
    expect(DEFAULT_SAMPLE_RATE).toBe(48000);
    expect(DEFAULT_CHANNELS).toBe(2);
    expect(DEFAULT_FORMAT).toBe(AudioFormat.F32);
  });

  test("DEFAULT_PLAYBACK_DEVICE matches SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK", () => {
    expect(DEFAULT_PLAYBACK_DEVICE).toBe(0xffffffff);
  });
});
