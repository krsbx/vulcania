import { afterAll, describe, expect, test } from "bun:test";
import type { Worker as NodeWorker } from "node:worker_threads";
import { buildWav } from "../wav/test-helpers.ts";
import { AudioFormat } from "../enums.ts";
import {
  generateToneAsync,
  loadMixAudioAsync,
  parseWavAsync,
  terminateAudioWorker,
} from "./async.ts";
import { WORKER_STATE } from "./constants.ts";
import { AudioWorkerOp } from "./enums.ts";
import type { MixerHandle, WorkerRequest } from "./types.ts";

afterAll(async () => {
  await terminateAudioWorker();
});

describe("audio workers async", () => {
  test("terminateAudioWorker is a safe no-op when idle", async () => {
    await terminateAudioWorker();
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("parseWavAsync decodes WAV off-thread without mutating caller buffer", async () => {
    const wav = buildWav({ channels: 2, sampleRate: 8000, frames: 8 });
    const snapshot = wav.slice();

    const parsed = await parseWavAsync(wav);

    expect(parsed.spec).toEqual({
      format: AudioFormat.S16,
      channels: 2,
      freq: 8000,
    });
    expect(parsed.data.byteLength).toBe(32);
    expect(wav).toEqual(snapshot);
  });

  test("generateToneAsync produces PCM bytes off-thread", async () => {
    const pcm = await generateToneAsync({
      frequency: 1,
      durationMs: 1000,
      sampleRate: 4,
      channels: 1,
      format: AudioFormat.S16,
      gain: 1,
    });

    expect(pcm.byteLength).toBe(8);
    const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    expect(view.getInt16(0, true)).toBe(0);
    expect(view.getInt16(2, true)).toBe(32767);
    expect(view.getInt16(6, true)).toBe(-32767);
  });

  test("terminateAudioWorker rejects pending jobs and clears worker state", async () => {
    let terminated = false;
    WORKER_STATE.worker = {
      terminate: () => {
        terminated = true;
        return Promise.resolve(0);
      },
    } as unknown as NodeWorker;

    let rejected: unknown = null;
    const pendingPromise = new Promise<void>((resolve, reject) => {
      WORKER_STATE.pending.set(99999, {
        resolve: () => resolve(),
        reject: (err) => {
          rejected = err;
          reject(err);
        },
      });
    });

    await terminateAudioWorker();

    await expect(pendingPromise).rejects.toThrow(/Audio worker terminated/);
    expect(terminated).toBe(true);
    expect(rejected).not.toBeNull();
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("loadMixAudioAsync dispatches with null and non-null mixer handle", async () => {
    const received: WorkerRequest[] = [];
    WORKER_STATE.worker = {
      postMessage: (req: WorkerRequest) => {
        received.push(req);
        const job = WORKER_STATE.pending.get(req.id);
        if (!job) return;
        WORKER_STATE.pending.delete(req.id);
        job.resolve(321 as never);
      },
      terminate: () => Promise.resolve(0),
    } as unknown as NodeWorker;

    try {
      const h1 = await loadMixAudioAsync(null, "/tmp/sound.ogg");
      expect(Number(h1)).toBe(321);
      expect(received[0]).toMatchObject({
        type: AudioWorkerOp.LoadMixAudio,
        mixerPtr: null,
        path: "/tmp/sound.ogg",
        predecode: true,
      });

      const h2 = await loadMixAudioAsync(
        99 as unknown as MixerHandle,
        "/tmp/music.mp3",
        false
      );
      expect(Number(h2)).toBe(321);
      expect(received[1]).toMatchObject({
        type: AudioWorkerOp.LoadMixAudio,
        mixerPtr: 99,
        path: "/tmp/music.mp3",
        predecode: false,
      });
    } finally {
      WORKER_STATE.worker = null;
      WORKER_STATE.pending.clear();
    }
  });
});
