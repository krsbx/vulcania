/** @vulcania/audio — push-model audio over SDL_AudioStream. Zero callbacks across the FFI. */
export {
  DEFAULT_CHANNELS,
  DEFAULT_FORMAT,
  DEFAULT_PLAYBACK_DEVICE,
  DEFAULT_SAMPLE_RATE,
} from "./constants.ts";
export { AudioFormat, WavChunkKind, WavPhase } from "./enums.ts";
export { AudioPlayer } from "./player.ts";
export { bytesPerFrame, readAudioSpec, writeAudioSpec } from "./spec.ts";
export { generateTone, type GenerateToneOptions } from "./tone.ts";
export type {
  AudioPlayerOptions,
  AudioSpec,
  StreamStats,
  WavData,
} from "./types.ts";
export { streamWav } from "./wav-stream.ts";
export { parseWav, WavChunkReader, type WavEvents } from "./wav/index.ts";
export {
  AudioWorkerOp,
  generateToneAsync,
  loadMixAudioAsync,
  parseWavAsync,
  terminateAudioWorker,
} from "./workers/index.ts";
export type {
  MixAudioHandle,
  MixerHandle,
  WorkerRequest as AudioWorkerRequest,
  WorkerResponse as AudioWorkerResponse,
} from "./workers/index.ts";
