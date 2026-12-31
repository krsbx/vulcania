/**
 * VideoPlayer — drives a VideoBackend (default: WebMVideoBackend over
 * libvulcania_video), syncs frames against a monotonic clock + optional
 * @vulcania/audio playback, and uploads I420 or RGBA32 frames to an SDL3
 * streaming texture drawn by the Video Custom widget.
 */
import { AudioFormat, AudioPlayer } from "@vulcania/audio";
import { sdl } from "@vulcania/bindings";
import type { TextureHandle } from "@vulcania/gpu";
import { WebMVideoBackend } from "../backend/index.ts";
import {
  VideoErrorCode,
  VideoFit,
  VideoReadStatus,
  VideoState,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type {
  CloseVideoOptions,
  VideoBackend,
  VideoInfo,
  VideoPlayerOptions,
} from "../types.ts";
import { videoFrameByteSize } from "../utils.ts";
import { createStreamingTexture, updateVideoTexture } from "./utils.ts";

const AUDIO_CHUNK_BYTES = 65536;
const DEFAULT_AUDIO_PREBUFFER_MS = 250;

export class VideoPlayer {
  public readonly fit: VideoFit;

  private readonly _backend: VideoBackend;
  private readonly _audioEnabled: boolean;
  private readonly _loop: boolean;

  private _state: VideoState = VideoState.Idle;
  private _info: VideoInfo | null = null;
  private _lastError: VideoError | null = null;

  private _frameBuffer: Uint8Array | null = null;
  private _audioBuffer: Uint8Array | null = null;
  private _audioPlayer: AudioPlayer | null = null;
  private _texture: TextureHandle | null = null;
  private _textureDirty = false;

  private _currentPtsMs = 0;
  private _pendingVideoPtsMs: number | null = null;
  private _clockAnchorWallMs = 0;
  private _clockAnchorPtsMs = 0;
  private _audioEof = false;

  public constructor(options: VideoPlayerOptions = {}) {
    this._backend = options.backend ?? new WebMVideoBackend();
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

  public get backendName(): string {
    return this._backend.name;
  }

  public get texture(): TextureHandle | null {
    return this._texture;
  }

  public open(path: string): VideoInfo {
    this.close();
    this._lastError = null;

    try {
      const info = this._backend.open(path);
      this._info = info;
      this._frameBuffer = new Uint8Array(
        videoFrameByteSize(info.width, info.height, info.pixelFormat)
      );
      this._audioEof = !info.hasAudio;

      if (this._audioEnabled && info.hasAudio) {
        this._audioBuffer = new Uint8Array(AUDIO_CHUNK_BYTES);
        this._audioPlayer = new AudioPlayer({
          format: AudioFormat.S16,
          channels: info.audioChannels,
          sampleRate: info.audioSampleRate,
        });
      }

      const first = this._backend.readVideo(this._frameBuffer);

      if (first.status === VideoReadStatus.Ok) {
        this._currentPtsMs = first.ptsMs;
        this._pendingVideoPtsMs = null;
        this._textureDirty = true;
      }

      this._state = VideoState.Paused;
      return info;
    } catch (err) {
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

  public seek(ptsMs: number, nowMs: number = performance.now()): void {
    if (!this._info || !this._frameBuffer) return;

    const clamped =
      this._info.durationMs !== null
        ? Math.min(Math.max(0, ptsMs), this._info.durationMs)
        : Math.max(0, ptsMs);

    this._backend.seek(clamped);
    this._audioPlayer?.clear?.();
    this._audioEof = !this._info.hasAudio;
    this._pendingVideoPtsMs = null;
    this._clockAnchorWallMs = nowMs;
    this._clockAnchorPtsMs = clamped;
    this._currentPtsMs = clamped;

    const frame = this._backend.readVideo(this._frameBuffer);

    if (frame.status === VideoReadStatus.Ok) {
      this._currentPtsMs = frame.ptsMs;
      this._clockAnchorPtsMs = frame.ptsMs;
      this._textureDirty = true;
    }
  }

  public tick(nowMs: number = performance.now()): boolean {
    if (
      this._state !== VideoState.Playing ||
      !this._info ||
      !this._frameBuffer
    ) {
      return false;
    }

    const targetPtsMs =
      this._clockAnchorPtsMs + (nowMs - this._clockAnchorWallMs);
    this.pumpAudio(targetPtsMs);

    let updated = false;

    while (true) {
      if (
        this._pendingVideoPtsMs !== null &&
        this._pendingVideoPtsMs > targetPtsMs
      ) {
        break;
      }

      const result = this._backend.readVideo(this._frameBuffer);

      if (result.status === VideoReadStatus.Eof) {
        if (this._loop) {
          this.seek(0, nowMs);
          return true;
        }

        this._audioPlayer?.pause();
        this._state = VideoState.Ended;

        return updated;
      }

      this._currentPtsMs = result.ptsMs;
      this._pendingVideoPtsMs = result.ptsMs;
      this._textureDirty = true;
      updated = true;

      if (result.ptsMs >= targetPtsMs) {
        break;
      }
    }

    return updated;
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

  /**
   * Release backend, audio stream, and SDL texture.
   * Pass `{ destroySdl: false }` after `App.run()` returns (`SDL_Quit()` has
   * already destroyed renderer textures and the audio subsystem).
   */
  public close(options?: CloseVideoOptions): void {
    const destroySdl = options?.destroySdl !== false;
    this._backend.close();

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
    this._audioBuffer = null;
    this._info = null;
    this._currentPtsMs = 0;
    this._pendingVideoPtsMs = null;
    this._textureDirty = false;
    this._audioEof = false;
    this._state = VideoState.Idle;
  }

  private pumpAudio(targetPtsMs: number): void {
    if (!this._audioPlayer || !this._audioBuffer || this._audioEof) return;

    while (true) {
      const result = this._backend.readAudio(this._audioBuffer);

      if (result.status === VideoReadStatus.Eof) {
        this._audioEof = true;
        return;
      }

      if (result.bytes > 0) {
        this._audioPlayer.push(this._audioBuffer.subarray(0, result.bytes));
      }

      if (result.ptsMs > targetPtsMs + DEFAULT_AUDIO_PREBUFFER_MS) {
        return;
      }
    }
  }
}
