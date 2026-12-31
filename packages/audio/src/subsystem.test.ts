import * as realBindings from "@vulcania/bindings";
import { afterAll, describe, expect, mock, test } from "bun:test";

describe("ensureAudioSubsystem", () => {
  afterAll(() => {
    mock.module("@vulcania/bindings", () => ({ ...realBindings }));
  });

  test("throws when SDL_InitSubSystem returns false", async () => {
    mock.module("@vulcania/bindings", () => ({
      ...realBindings,
      sdl: {
        SDL_InitSubSystem: () => false,
        SDL_GetError: () => "no audio backend",
      },
    }));

    const freshPath = `${import.meta.dir}/subsystem.ts?fail=${Date.now()}`;
    const mod = (await import(freshPath)) as {
      ensureAudioSubsystem: () => void;
    };
    expect(() => mod.ensureAudioSubsystem()).toThrow(
      "SDL_InitSubSystem(AUDIO): no audio backend"
    );
  });
});
