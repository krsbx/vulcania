/**
 * Shared playback state, clock anchoring, audio lifecycle, SDL3 texture
 * upload, and error wrapping for VideoPlayer and AsyncVideoPlayer.
 */
import { AudioFormat, AudioPlayer } from "@vulcania/audio";
import { sdl } from "@vulcania/bindings";
import type { TextureHandle } from "@vulcania/gpu";
import { VideoErrorCode, VideoFit, VideoState } from "../enums.ts";
import { VideoError } from "../error.ts";
import type {
  CloseVideoOptions,
  VideoInfo,
  VideoPlayerContract,
  VideoPlayerOptions,
} from "../types.ts";
import { videoFrameByteSize } from "../utils.ts";
import { createStreamingTexture, updateVideoTexture } from "./utils.ts";

export const AUDIO_CHUNK_BYTES = 65536;
export const DEFAULT_AUDIO_PREBUFFER_MS = 250;

export abstract class BaseVideoPlayer implements VideoPlayerContract {
  public readonly fit: VideoFit;
  public abstract readonly backendName: string;

  protected readonly _audioEnabled: boolean;
  protected readonly _loop: boolean;

  protected _state: VideoState = VideoState.Idle;
  protected _info: VideoInfo | null = null;
  protected _lastError: VideoError | null = null;

  protected _frameBuffer: Uint8Array | null = null;
  protected _audioPlayer: AudioPlayer | null = null;
  protected _texture: TextureHandle | null = null;
  protected _textureDirty = false;

  protected _currentPtsMs = 0;
  protected _pendingVideoPtsMs: number | null = null;
  protected _clockAnchorWallMs = 0;
  protected _clockAnchorPtsMs = 0;
  protected _audioEof = false;

  protected constructor(options: Omit<VideoPlayerOptions, "backend"> = {}) {
    this._audioEnabled = options.audio ?? true;
    this._loop = options.loop ?? false;
    this.fit = options.fit ?? VideoFit.Contain;
  }

  public get state(): VideoState {
    return this._state;
  }

  public get info(): VideoInfo | null {
    return this._info;
  }

  public get currentPtsMs(): number {
    return this._currentPtsMs;
  }

  public get error(): VideoError | null {
    return this._lastError;
  }

  public get texture(): TextureHandle | null {
    return this._texture;
  }

  public open(_path: string): VideoInfo | Promise<VideoInfo> {
    throw new Error("open() is not implemented");
  }

  public seek(_ptsMs: number, _nowMs?: number): void {
    throw new Error("seek() is not implemented");
  }

  public tick(_nowMs?: number): boolean {
    throw new Error("tick() is not implemented");
  }

  public close(_options?: CloseVideoOptions): void {
    throw new Error("close() is not implemented");
  }

  public play(nowMs: number = performance.now()): void {
    if (!this._info) return;

    if (this._state === VideoState.Ended) {
      this.seek(0, nowMs);
    }

    this._clockAnchorWallMs = nowMs;
    this._clockAnchorPtsMs = this._currentPtsMs;
    this._audioPlayer?.resume?.();
    this._state = VideoState.Playing;
  }

  public pause(): void {
    if (this._state !== VideoState.Playing) return;

    this._audioPlayer?.pause?.();
    this._state = VideoState.Paused;
  }

  public syncTexture(renderer: unknown): TextureHandle | null {
    if (!this._info || !this._frameBuffer) return this._texture;
    if (!this._textureDirty && this._texture) return this._texture;

    const { width, height, pixelFormat } = this._info;

    if (!this._texture) {
      this._texture = createStreamingTexture(
        renderer,
        width,
        height,
        pixelFormat
      );
    }

    updateVideoTexture({
      texture: this._texture,
      frameBuffer: this._frameBuffer,
      width,
      height,
      pixelFormat,
    });

    this._textureDirty = false;
    return this._texture;
  }

  protected initStream(info: VideoInfo): void {
    this._info = info;
    this._frameBuffer = new Uint8Array(
      videoFrameByteSize(info.width, info.height, info.pixelFormat)
    );
    this._audioEof = !info.hasAudio;

    if (this._audioEnabled && info.hasAudio) {
      this._audioPlayer = new AudioPlayer({
        format: AudioFormat.S16,
        channels: info.audioChannels,
        sampleRate: info.audioSampleRate,
      });
    }
  }

  protected clampPts(ptsMs: number): number {
    if (!this._info) return Math.max(0, ptsMs);
    return this._info.durationMs !== null
      ? Math.min(Math.max(0, ptsMs), this._info.durationMs)
      : Math.max(0, ptsMs);
  }

  protected recordOpenError(err: unknown): never {
    const videoErr =
      err instanceof VideoError
        ? err
        : new VideoError(
            VideoErrorCode.OpenFailed,
            err instanceof Error ? err.message : String(err),
            { cause: err }
          );

    this._state = VideoState.Error;
    this._lastError = videoErr;

    throw videoErr;
  }

  protected releaseResources(options?: CloseVideoOptions): void {
    const destroySdl = options?.destroySdl !== false;

    if (this._audioPlayer) {
      if (destroySdl) {
        this._audioPlayer.destroy();
      }
      this._audioPlayer = null;
    }

    if (this._texture) {
      if (destroySdl) {
        sdl.SDL_DestroyTexture({ texture: this._texture });
      }
      this._texture = null;
    }

    this._frameBuffer = null;
    this._info = null;
    this._currentPtsMs = 0;
    this._pendingVideoPtsMs = null;
    this._textureDirty = false;
    this._audioEof = false;
    this._state = VideoState.Idle;
  }
}