import type { GenerateToneOptions } from "../tone.ts";
import type { WavData } from "../types.ts";
import { AudioWorkerOp } from "./enums.ts";
import { audioWorkerClient, runInAudioWorker } from "./spawner.ts";
import type { MixAudioHandle, MixerHandle } from "./types.ts";

/**
 * Parse a WAV buffer on a background worker thread, transferring PCM bytes
 * zero-copy back to the main thread. Copies `data` before sending so caller
 * memory stays intact.
 */
export function parseWavAsync(data: Uint8Array): Promise<WavData> {
  const copy = data.slice();

  return runInAudioWorker<WavData>(
    (id) => ({
      id,
      type: AudioWorkerOp.ParseWav,
      data: copy,
    }),
    [copy.buffer]
  );
}

/**
 * Generate a sine tone PCM buffer on a background worker thread, transferring
 * the resulting `Uint8Array` back zero-copy.
 */
export function generateToneAsync(
  options: GenerateToneOptions
): Promise<Uint8Array> {
  return runInAudioWorker<Uint8Array>((id) => ({
    id,
    type: AudioWorkerOp.GenerateTone,
    options,
  }));
}

/**
 * Decode an audio file via `SDL3_mixer` (`MIX_LoadAudio`) on a background
 * worker thread. Caller owns the returned `MixAudioHandle` and must free it
 * with `mixer.MIX_DestroyAudio({ audio })`.
 */
export async function loadMixAudioAsync(
  mixerHandle: MixerHandle | null,
  path: string,
  predecode = true
): Promise<MixAudioHandle> {
  const audioPtr = await runInAudioWorker<number>((id) => ({
    id,
    type: AudioWorkerOp.LoadMixAudio,
    mixerPtr: mixerHandle === null ? null : Number(mixerHandle),
    path,
    predecode,
  }));

  return audioPtr as unknown as MixAudioHandle;
}

/** Terminate the background audio worker if running. */
export async function terminateAudioWorker(): Promise<void> {
  await audioWorkerClient.terminate();
}
