import * as realBindings from "@vulcania/bindings";
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WavChunkReader } from "./wav/reader.ts";
import { buildWav } from "./wav/test-helpers.ts";
import { AudioFormat } from "./enums.ts";
import type { AudioPlayer } from "./player.ts";
import type { AudioStreamHandle } from "./types.ts";

const FAKE_CONVERTER = {
  __brand: "AudioStream",
} as unknown as AudioStreamHandle;

interface StreamSdlMocks {
  createStream: ReturnType<typeof mock<() => AudioStreamHandle | null>>;
  putData: ReturnType<typeof mock<(args: { len: number }) => boolean>>;
  getAvailable: ReturnType<typeof mock<() => number>>;
  getData: ReturnType<typeof mock<(args: { len: number }) => number>>;
  destroyStream: ReturnType<typeof mock<() => void>>;
  getError: ReturnType<typeof mock<() => string>>;
}

function createStreamSdlMocks(): StreamSdlMocks {
  let pendingBytes = 0;
  return {
    createStream: mock((): AudioStreamHandle | null => FAKE_CONVERTER),
    putData: mock((args: { len: number }): boolean => {
      pendingBytes += args.len;
      return true;
    }),
    getAvailable: mock(() => pendingBytes),
    getData: mock((args: { len: number }): number => {
      const take = Math.min(pendingBytes, args.len);
      pendingBytes -= take;
      return take;
    }),
    destroyStream: mock(() => {}),
    getError: mock(() => "mock stream error"),
  };
}

let mocks: StreamSdlMocks = createStreamSdlMocks();

mock.module("@vulcania/bindings", () => ({
  ...realBindings,
  sdl: {
    SDL_CreateAudioStream: () => mocks.createStream(),
    SDL_PutAudioStreamData: (args: { len: number }) => mocks.putData(args),
    SDL_GetAudioStreamAvailable: () => mocks.getAvailable(),
    SDL_GetAudioStreamData: (args: { len: number }) => mocks.getData(args),
    SDL_DestroyAudioStream: () => mocks.destroyStream(),
    SDL_GetError: () => mocks.getError(),
  },
}));

const { streamWav } = (await import(
  `${import.meta.dir}/wav-stream.ts?mocked=${Date.now()}`
)) as typeof import("./wav-stream.ts");

afterAll(() => {
  mock.module("@vulcania/bindings", () => ({ ...realBindings }));
});

function makeMockPlayer(
  overrides: {
    format?: AudioFormat;
    channels?: number;
    sampleRate?: number;
    deviceSampleFrames?: number;
    queuedValues?: number[];
  } = {}
): { player: AudioPlayer; pushed: Uint8Array[] } {
  const pushed: Uint8Array[] = [];
  let queueIdx = 0;
  const queuedValues = overrides.queuedValues ?? [0];

  const player = {
    format: overrides.format ?? AudioFormat.F32,
    channels: overrides.channels ?? 2,
    sampleRate: overrides.sampleRate ?? 48000,
    deviceSpec: {
      format: AudioFormat.F32,
      channels: 2,
      freq: 48000,
    },
    deviceSampleFrames: overrides.deviceSampleFrames ?? 512,
    get queued(): number {
      const val = queuedValues[Math.min(queueIdx, queuedValues.length - 1)]!;
      queueIdx++;
      return val;
    },
    push(data: Uint8Array): void {
      pushed.push(data.slice());
    },
  } as unknown as AudioPlayer;

  return { player, pushed };
}

function streamFromChunks(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk);
      }
      controller.close();
    },
  });
}

describe("streamWav", () => {
  beforeEach(() => {
    mocks = createStreamSdlMocks();
  });

  test("streams from ReadableStream with frame alignment and backpressure", async () => {
    const wav = buildWav({ channels: 2, sampleRate: 48000, frames: 8 });
    const chunks: Uint8Array[] = [];
    for (let i = 0; i < wav.length; i++) {
      chunks.push(wav.subarray(i, i + 1));
    }

    const { player, pushed } = makeMockPlayer({
      queuedValues: [200_000, 0],
    });
    const stats = await streamWav(player, streamFromChunks(chunks));

    expect(stats.bytesStreamed).toBe(wav.byteLength);
    expect(stats.bytesPushed).toBeGreaterThan(0);
    expect(stats.durationSeconds).toBeGreaterThan(0);
    expect(pushed.length).toBeGreaterThan(0);
    expect(mocks.destroyStream).toHaveBeenCalledTimes(1);
  });

  test("streams from file path and applies backpressure poll", async () => {
    const dir = mkdtempSync(join(tmpdir(), "vulcania-wav-stream-"));
    const filePath = join(dir, "sample.wav");
    const wav = buildWav({ channels: 2, sampleRate: 48000, frames: 32 });
    writeFileSync(filePath, wav);

    try {
      const { player } = makeMockPlayer({
        queuedValues: [200_000, 0],
      });
      const stats = await streamWav(player, filePath);
      expect(stats.bytesStreamed).toBe(wav.byteLength);
      expect(stats.bytesPushed).toBe(32 * 4);
      expect(mocks.destroyStream).toHaveBeenCalledTimes(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("breaks drain loop when SDL_GetAudioStreamData returns 0", async () => {
    mocks.getAvailable.mockImplementation(() => 64);
    mocks.getData.mockImplementation(() => 0);

    const wav = buildWav({ channels: 2, sampleRate: 48000, frames: 4 });
    const { player } = makeMockPlayer();
    const stats = await streamWav(player, streamFromChunks([wav]));

    expect(stats.bytesPushed).toBe(0);
    expect(mocks.destroyStream).toHaveBeenCalledTimes(1);
  });

  test("throws when SDL_CreateAudioStream fails", async () => {
    mocks.createStream.mockImplementationOnce(() => null);

    const wav = buildWav({ channels: 2, sampleRate: 48000, frames: 4 });
    const { player } = makeMockPlayer();

    await expect(streamWav(player, streamFromChunks([wav]))).rejects.toThrow(
      "SDL_CreateAudioStream: mock stream error"
    );
    expect(mocks.destroyStream).not.toHaveBeenCalled();
  });

  test("throws and destroys converter when SDL_PutAudioStreamData fails", async () => {
    mocks.putData.mockImplementationOnce(() => false);

    const wav = buildWav({ channels: 2, sampleRate: 48000, frames: 4 });
    const { player } = makeMockPlayer();

    await expect(streamWav(player, streamFromChunks([wav]))).rejects.toThrow(
      "SDL_PutAudioStreamData: mock stream error"
    );
    expect(mocks.destroyStream).toHaveBeenCalledTimes(1);
  });

  test("throws when WAV data ends mid-frame", async () => {
    const wav = buildWav({ channels: 2, sampleRate: 48000, frames: 4 });
    const truncated = wav.slice();
    const dataIdx = 40;
    const view = new DataView(truncated.buffer);
    const oldSize = view.getUint32(dataIdx, true);
    view.setUint32(dataIdx, oldSize - 1, true);
    const shrunk = truncated.subarray(0, 44 + oldSize - 1);

    const { player } = makeMockPlayer();
    await expect(streamWav(player, streamFromChunks([shrunk]))).rejects.toThrow(
      /trailing byte/
    );
    expect(mocks.destroyStream).toHaveBeenCalledTimes(1);
  });

  test("returns durationSeconds 0 when player channels is 0", async () => {
    const wav = buildWav({ channels: 2, sampleRate: 48000, frames: 4 });
    const { player } = makeMockPlayer({ channels: 0 });
    const stats = await streamWav(player, streamFromChunks([wav]));
    expect(stats.durationSeconds).toBe(0);
  });

  test("throws when data callback fires before fmt (defensive guard)", async () => {
    const pushSpy = spyOn(WavChunkReader.prototype, "push").mockImplementation(
      function (this: WavChunkReader): void {
        const events = (
          this as unknown as {
            events: { onData: (chunk: Uint8Array) => void };
          }
        ).events;
        events.onData(new Uint8Array([0, 0]));
      }
    );
    try {
      const { player } = makeMockPlayer();
      await expect(
        streamWav(player, streamFromChunks([new Uint8Array([0])]))
      ).rejects.toThrow("WAV data chunk arrived before fmt");
    } finally {
      pushSpy.mockRestore();
    }
  });
});
