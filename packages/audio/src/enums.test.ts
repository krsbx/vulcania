import { AudioFormat as GeneratedAudioFormat } from "@vulcania/bindings";
import { describe, expect, test } from "bun:test";
import { AudioFormat, WavChunkKind, WavPhase } from "./enums.ts";

describe("audio enums", () => {
  test("AudioFormat mirrors little-endian SDL_AudioFormat values", () => {
    expect(AudioFormat.F32).toBe(GeneratedAudioFormat.SDL_AUDIO_F32LE);
    expect(AudioFormat.S16).toBe(GeneratedAudioFormat.SDL_AUDIO_S16LE);
    expect(AudioFormat.S32).toBe(GeneratedAudioFormat.SDL_AUDIO_S32LE);
    expect(AudioFormat.U8).toBe(GeneratedAudioFormat.SDL_AUDIO_U8);
  });

  test("WavPhase defines all RIFF walker phases", () => {
    expect(WavPhase).toEqual({
      Riff: "riff",
      Header: "header",
      Body: "body",
      Pad: "pad",
    });
  });

  test("WavChunkKind defines canonical 4-byte RIFF chunk ids", () => {
    expect(WavChunkKind).toEqual({
      Fmt: "fmt ",
      Data: "data",
      Skip: "skip",
    });
  });
});
