import type { VideoFit, VideoPixelFormat, VideoReadStatus } from "./enums.ts";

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
