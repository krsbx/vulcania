import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import type { TextureHandle } from "@vulcania/gpu";
import {
  VideoErrorCode,
  VideoFit,
  VideoPixelFormat,
  VideoState,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type { VideoInfo } from "../types.ts";
import { BaseVideoPlayer } from "./base.ts";
import * as playerUtils from "./utils.ts";

const FAKE_TEXTURE = {} as TextureHandle;

const audioInstance = {
  resume: mock(() => {}),
  pause: mock(() => {}),
  clear: mock(() => {}),
  push: mock(() => {}),
  destroy: mock(() => {}),
};

const actualAudio = await import("@vulcania/audio");
mock.module("@vulcania/audio", () => ({
  ...actualAudio,
  AudioPlayer: class MockAudioPlayer {
    public resume = audioInstance.resume;
    public pause = audioInstance.pause;
    public clear = audioInstance.clear;
    public push = audioInstance.push;
    public destroy = audioInstance.destroy;
  },
}));

const actualBindings = await import("@vulcania/bindings");
const mockDestroyTexture = mock(() => {});
mock.module("@vulcania/bindings", () => ({
  ...actualBindings,
  sdl: {
    ...actualBindings.sdl,
    SDL_DestroyTexture: mockDestroyTexture,
  },
}));

const baseInfo: VideoInfo = {
  width: 4,
  height: 4,
  pixelFormat: VideoPixelFormat.I420,
  durationMs: 1000,
  hasAudio: true,
  audioSampleRate: 48000,
  audioChannels: 2,
};

class TestPlayer extends BaseVideoPlayer {
  public readonly backendName = "test";
  public readonly seeks: number[] = [];

  public constructor(audio = true) {
    super({ audio, fit: VideoFit.Cover });
  }

  public setup(info: VideoInfo = baseInfo): void {
    this.initStream(info);
    this._textureDirty = true;
    this._state = VideoState.Paused;
  }

  public setEnded(): void {
    this._state = VideoState.Ended;
  }

  public clamp(ptsMs: number): number {
    return this.clampPts(ptsMs);
  }

  public failOpen(err: unknown): never {
    return this.recordOpenError(err);
  }

  public release(destroySdl = true): void {
    this.releaseResources({ destroySdl });
  }

  public override seek(ptsMs: number): void {
    this.seeks.push(ptsMs);
  }
}

class BarePlayer extends BaseVideoPlayer {
  public readonly backendName = "bare";

  public constructor() {
    super();
  }
}

let spies: Array<{ mockRestore(): void }> = [];

beforeEach(() => {
  audioInstance.resume.mockClear();
  audioInstance.pause.mockClear();
  audioInstance.clear.mockClear();
  audioInstance.destroy.mockClear();
  mockDestroyTexture.mockClear();
  spies = [
    spyOn(playerUtils, "createStreamingTexture").mockReturnValue(FAKE_TEXTURE),
    spyOn(playerUtils, "updateVideoTexture").mockImplementation(() => {}),
  ];
});

afterEach(() => {
  for (const s of spies) s.mockRestore();
  spies = [];
});

describe("BaseVideoPlayer", () => {
  test("initializes stream, getters, play, pause, and Ended replay", () => {
    const p = new TestPlayer(true);
    expect(p.fit).toBe(VideoFit.Cover);
    expect(p.state).toBe(VideoState.Idle);
    expect(p.info).toBeNull();
    expect(p.currentPtsMs).toBe(0);
    expect(p.error).toBeNull();
    expect(p.texture).toBeNull();

    p.setup();
    expect(p.info).toEqual(baseInfo);
    expect(p.state).toBe(VideoState.Paused);

    p.play(100);
    expect(p.state).toBe(VideoState.Playing);
    expect(audioInstance.resume).toHaveBeenCalledTimes(1);

    p.pause();
    expect(p.state).toBe(VideoState.Paused);
    expect(audioInstance.pause).toHaveBeenCalledTimes(1);

    p.setEnded();
    p.play(200);
    expect(p.seeks).toEqual([0]);
    expect(p.state).toBe(VideoState.Playing);
  });

  test("clampPts clamps finite durations and allows live streams", () => {
    const p = new TestPlayer(false);
    expect(p.clamp(-50)).toBe(0);

    p.setup({ ...baseInfo, durationMs: 500 });
    expect(p.clamp(-10)).toBe(0);
    expect(p.clamp(999)).toBe(500);

    p.setup({ ...baseInfo, durationMs: null });
    expect(p.clamp(999)).toBe(999);
  });

  test("recordOpenError preserves VideoError and wraps generic Error", () => {
    const p = new TestPlayer(false);
    const existing = new VideoError(VideoErrorCode.MissingDecoder, "missing");

    expect(() => p.failOpen(existing)).toThrow(existing);
    expect(p.error).toBe(existing);
    expect(p.state).toBe(VideoState.Error);

    expect(() => p.failOpen(new Error("boom"))).toThrow(VideoError);
    expect(p.error?.code).toBe(VideoErrorCode.OpenFailed);
    expect(p.error?.message).toBe("boom");
  });

  test("syncTexture creates once and releaseResources respects destroySdl", () => {
    const p = new TestPlayer(true);
    expect(p.syncTexture({})).toBeNull();

    p.setup();
    expect(p.syncTexture({})).toBe(FAKE_TEXTURE);
    expect(p.syncTexture({})).toBe(FAKE_TEXTURE);

    p.release(false);
    expect(audioInstance.destroy).not.toHaveBeenCalled();
    expect(mockDestroyTexture).not.toHaveBeenCalled();

    p.setup();
    p.syncTexture({});
    p.release(true);
    expect(audioInstance.destroy).toHaveBeenCalledTimes(1);
    expect(mockDestroyTexture).toHaveBeenCalledWith({ texture: FAKE_TEXTURE });
    expect(p.state).toBe(VideoState.Idle);
  });

  test("default subclass methods throw not implemented", () => {
    const bare = new BarePlayer();

    expect(() => bare.open("demo.webm")).toThrow("open() is not implemented");
    expect(() => bare.seek(0)).toThrow("seek() is not implemented");
    expect(() => bare.tick()).toThrow("tick() is not implemented");
    expect(() => bare.close()).toThrow("close() is not implemented");
  });
});