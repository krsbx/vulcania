import * as realBindings from "@vulcania/bindings";
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test";
import {
  DEFAULT_CHANNELS,
  DEFAULT_FORMAT,
  DEFAULT_SAMPLE_RATE,
} from "./constants.ts";
import { AudioFormat } from "./enums.ts";
import { writeAudioSpec } from "./spec.ts";
import type { AudioStreamHandle } from "./types.ts";

const FAKE_STREAM = { __brand: "AudioStream" } as unknown as AudioStreamHandle;

interface SdlMocks {
  calls: string[];
  initSubSystem: ReturnType<typeof mock<() => boolean>>;
  openDevice: ReturnType<typeof mock<() => number>>;
  getFormat: ReturnType<
    typeof mock<
      (args: { spec: Uint8Array; sample_frames: Int32Array }) => boolean
    >
  >;
  createStream: ReturnType<typeof mock<() => AudioStreamHandle | null>>;
  bindStream: ReturnType<typeof mock<() => boolean>>;
  unbindStream: ReturnType<typeof mock<() => void>>;
  destroyStream: ReturnType<typeof mock<() => void>>;
  closeDevice: ReturnType<typeof mock<() => void>>;
  getQueued: ReturnType<typeof mock<() => number>>;
  putData: ReturnType<typeof mock<() => boolean>>;
  clearStream: ReturnType<typeof mock<() => boolean>>;
  setGain: ReturnType<typeof mock<() => boolean>>;
  pauseDevice: ReturnType<typeof mock<() => boolean>>;
  resumeDevice: ReturnType<typeof mock<() => boolean>>;
  devicePaused: ReturnType<typeof mock<() => boolean>>;
  getError: ReturnType<typeof mock<() => string>>;
}

function createSdlMocks(): SdlMocks {
  const calls: string[] = [];
  return {
    calls,
    initSubSystem: mock(() => true),
    openDevice: mock(() => {
      calls.push("openDevice");
      return 7;
    }),
    getFormat: mock(
      (args: { spec: Uint8Array; sample_frames: Int32Array }): boolean => {
        calls.push("getFormat");
        const bytes = writeAudioSpec({
          format: AudioFormat.F32,
          channels: 2,
          freq: 48000,
        });
        args.spec.set(bytes);
        args.sample_frames[0] = 512;
        return true;
      }
    ),
    createStream: mock((): AudioStreamHandle | null => {
      calls.push("createStream");
      return FAKE_STREAM;
    }),
    bindStream: mock(() => {
      calls.push("bindStream");
      return true;
    }),
    unbindStream: mock(() => {
      calls.push("unbindStream");
    }),
    destroyStream: mock(() => {
      calls.push("destroyStream");
    }),
    closeDevice: mock(() => {
      calls.push("closeDevice");
    }),
    getQueued: mock(() => 1024),
    putData: mock(() => true),
    clearStream: mock(() => true),
    setGain: mock(() => true),
    pauseDevice: mock(() => true),
    resumeDevice: mock(() => true),
    devicePaused: mock(() => true),
    getError: mock(() => "mock sdl error"),
  };
}

let mocks: SdlMocks = createSdlMocks();

mock.module("@vulcania/bindings", () => ({
  ...realBindings,
  sdl: {
    SDL_InitSubSystem: () => mocks.initSubSystem(),
    SDL_OpenAudioDevice: () => mocks.openDevice(),
    SDL_GetAudioDeviceFormat: (args: {
      spec: Uint8Array;
      sample_frames: Int32Array;
    }) => mocks.getFormat(args),
    SDL_CreateAudioStream: () => mocks.createStream(),
    SDL_BindAudioStream: () => mocks.bindStream(),
    SDL_UnbindAudioStream: () => mocks.unbindStream(),
    SDL_DestroyAudioStream: () => mocks.destroyStream(),
    SDL_CloseAudioDevice: () => mocks.closeDevice(),
    SDL_GetAudioStreamQueued: () => mocks.getQueued(),
    SDL_PutAudioStreamData: () => mocks.putData(),
    SDL_ClearAudioStream: () => mocks.clearStream(),
    SDL_SetAudioStreamGain: () => mocks.setGain(),
    SDL_PauseAudioDevice: () => mocks.pauseDevice(),
    SDL_ResumeAudioDevice: () => mocks.resumeDevice(),
    SDL_AudioDevicePaused: () => mocks.devicePaused(),
    SDL_GetError: () => mocks.getError(),
  },
}));

const { AudioPlayer } = (await import(
  `${import.meta.dir}/player.ts?mocked=${Date.now()}`
)) as typeof import("./player.ts");

afterAll(() => {
  mock.module("@vulcania/bindings", () => ({ ...realBindings }));
});

describe("AudioPlayer", () => {
  beforeEach(() => {
    mocks = createSdlMocks();
  });

  test("constructs with defaults and exposes getters", () => {
    const player = new AudioPlayer();

    expect(player.format).toBe(DEFAULT_FORMAT);
    expect(player.channels).toBe(DEFAULT_CHANNELS);
    expect(player.sampleRate).toBe(DEFAULT_SAMPLE_RATE);
    expect(player.deviceSpec).toEqual({
      format: AudioFormat.F32,
      channels: 2,
      freq: 48000,
    });
    expect(player.deviceSampleFrames).toBe(512);
    expect(player.bytesPerFrame).toBe(8);
    expect(player.queued).toBe(1024);
    expect(player.gain).toBe(1);
    expect(player.paused).toBe(true);

    player.destroy();
  });

  test("handles explicit options and push/clear/gain/pause/resume lifecycle", () => {
    const player = new AudioPlayer({
      format: AudioFormat.S16,
      channels: 1,
      sampleRate: 16000,
      device: 99,
    });

    expect(player.format).toBe(AudioFormat.S16);
    expect(player.channels).toBe(1);
    expect(player.sampleRate).toBe(16000);
    expect(player.bytesPerFrame).toBe(2);

    // Empty push is a no-op
    player.push(new Uint8Array(0));
    expect(mocks.putData).not.toHaveBeenCalled();

    player.push(new Uint8Array(16));
    expect(mocks.putData).toHaveBeenCalledTimes(1);

    player.clear();
    expect(mocks.clearStream).toHaveBeenCalledTimes(1);

    player.gain = 0.25;
    expect(player.gain).toBe(0.25);

    player.pause();
    expect(mocks.pauseDevice).toHaveBeenCalledTimes(1);

    player.resume();
    expect(mocks.resumeDevice).toHaveBeenCalledTimes(1);

    player.destroy();
    // Second destroy is idempotent
    player.destroy();
    expect(mocks.unbindStream).toHaveBeenCalledTimes(1);
    expect(mocks.destroyStream).toHaveBeenCalledTimes(1);
    expect(mocks.closeDevice).toHaveBeenCalledTimes(1);
  });

  test("constructor throws and cleans up on SDL failures", () => {
    mocks.openDevice.mockImplementationOnce(() => 0);
    expect(() => new AudioPlayer()).toThrow(
      "SDL_OpenAudioDevice: mock sdl error"
    );

    mocks.getFormat.mockImplementationOnce(() => false);
    expect(() => new AudioPlayer()).toThrow(
      "SDL_GetAudioDeviceFormat: mock sdl error"
    );
    expect(mocks.closeDevice).toHaveBeenCalledTimes(1);

    mocks.createStream.mockImplementationOnce(() => null);
    expect(() => new AudioPlayer()).toThrow(
      "SDL_CreateAudioStream: mock sdl error"
    );
    expect(mocks.closeDevice).toHaveBeenCalledTimes(2);

    mocks.bindStream.mockImplementationOnce(() => false);
    expect(() => new AudioPlayer()).toThrow(
      "SDL_BindAudioStream: mock sdl error"
    );
    expect(mocks.unbindStream).toHaveBeenCalledTimes(1);
    expect(mocks.destroyStream).toHaveBeenCalledTimes(1);
    expect(mocks.closeDevice).toHaveBeenCalledTimes(3);
  });

  test("operation methods throw on SDL errors", () => {
    const player = new AudioPlayer();

    mocks.putData.mockImplementationOnce(() => false);
    expect(() => player.push(new Uint8Array(4))).toThrow(
      "SDL_PutAudioStreamData: mock sdl error"
    );

    mocks.clearStream.mockImplementationOnce(() => false);
    expect(() => player.clear()).toThrow(
      "SDL_ClearAudioStream: mock sdl error"
    );

    mocks.setGain.mockImplementationOnce(() => false);
    expect(() => {
      player.gain = 0.5;
    }).toThrow("SDL_SetAudioStreamGain: mock sdl error");
    expect(player.gain).toBe(1);

    mocks.pauseDevice.mockImplementationOnce(() => false);
    expect(() => player.pause()).toThrow(
      "SDL_PauseAudioDevice: mock sdl error"
    );

    mocks.resumeDevice.mockImplementationOnce(() => false);
    expect(() => player.resume()).toThrow(
      "SDL_ResumeAudioDevice: mock sdl error"
    );

    player.destroy();
  });

  test("methods throw after destroy", () => {
    const player = new AudioPlayer();
    player.destroy();

    expect(() => player.queued).toThrow("AudioPlayer destroyed");
    expect(() => player.push(new Uint8Array(4))).toThrow(
      "AudioPlayer destroyed"
    );
    expect(() => player.clear()).toThrow("AudioPlayer destroyed");
    expect(() => {
      player.gain = 0.5;
    }).toThrow("AudioPlayer destroyed");
    expect(() => player.pause()).toThrow("AudioPlayer destroyed");
    expect(() => player.resume()).toThrow("AudioPlayer destroyed");
    expect(() => player.paused).toThrow("AudioPlayer destroyed");
  });
});
