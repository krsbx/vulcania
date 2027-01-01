import type { TextureHandle } from "@vulcania/gpu";
import type {
  VideoFit,
  VideoPixelFormat,
  VideoReadStatus,
  VideoState,
} from "./enums.ts";
import type { VideoError } from "./error.ts";

export interface VideoInfo {
  width: number;
  height: number;
  pixelFormat: VideoPixelFormat;
  /** Duration in milliseconds, or null when unknown/live. */
  durationMs: number | null;
  hasAudio: boolean;
  audioSampleRate: number;
  audioChannels: number;
}

export interface VideoReadResult {
  status: VideoReadStatus;
  ptsMs: number;
  bytes: number;
}

export interface VideoRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ComputeFitRectOptions {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  videoWidth: number;
  videoHeight: number;
  fit: VideoFit;
}

export interface VideoBackend {
  readonly name: string;
  open(path: string): VideoInfo;
  readVideo(dst: Uint8Array): VideoReadResult;
  readAudio(dstPcm: Uint8Array): VideoReadResult;
  seek(ptsMs: number): void;
  close(): void;
}

export interface VideoPlayerOptions {
  /** Override the default libvulcania_video backend (useful for tests or plugins like @vulcania/video-ffmpeg). */
  backend?: VideoBackend;
  /** Enable audio output via @vulcania/audio (default: true). */
  audio?: boolean;
  /** Loop automatically when reaching EOF (default: false). */
  loop?: boolean;
  /** Preferred frame fit mode for the Video widget (default: contain). */
  fit?: VideoFit;
}

export interface CloseVideoOptions {
  /** Set false after `App.run()` returns (`SDL_Quit()` already ran). */
  destroySdl?: boolean;
}

export interface VideoPlayerContract {
  readonly fit: VideoFit;
  readonly backendName: string;
  readonly state: VideoState;
  readonly info: VideoInfo | null;
  readonly currentPtsMs: number;
  readonly error: VideoError | null;
  readonly texture: TextureHandle | null;

  open(path: string): VideoInfo | Promise<VideoInfo>;
  play(nowMs?: number): void;
  pause(): void;
  seek(ptsMs: number, nowMs?: number): void;
  tick(nowMs?: number): boolean;
  syncTexture(renderer: unknown): TextureHandle | null;
  close(options?: CloseVideoOptions): void;
}
