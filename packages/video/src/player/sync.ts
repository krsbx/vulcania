/**
 * VideoPlayer — synchronous player driving a VideoBackend (default:
 * WebMVideoBackend over libvulcania_video).
 */
import { WebMVideoBackend } from "../backend/index.ts";
import { VideoReadStatus, VideoState } from "../enums.ts";
import type {
  CloseVideoOptions,
  VideoBackend,
  VideoInfo,
  VideoPlayerOptions,
} from "../types.ts";
import {
  AUDIO_CHUNK_BYTES,
  BaseVideoPlayer,
  DEFAULT_AUDIO_PREBUFFER_MS,
} from "./base.ts";

export class VideoPlayer extends BaseVideoPlayer {
  private readonly _backend: VideoBackend;
  private _audioBuffer: Uint8Array | null = null;

  public constructor(options: VideoPlayerOptions = {}) {
    super(options);
    this._backend = options.backend ?? new WebMVideoBackend();
  }

  public get backendName(): string {
    return this._backend.name;
  }

  public override open(path: string): VideoInfo {
    this.close();
    this._lastError = null;

    try {
      const info = this._backend.open(path);
      this.initStream(info);

      if (this._audioPlayer) {
        this._audioBuffer = new Uint8Array(AUDIO_CHUNK_BYTES);
      }

      const first = this._backend.readVideo(this._frameBuffer!);

      if (first.status === VideoReadStatus.Ok) {
        this._currentPtsMs = first.ptsMs;
        this._pendingVideoPtsMs = null;
        this._textureDirty = true;
      }

      this._state = VideoState.Paused;
      return info;
    } catch (err) {
      this.recordOpenError(err);
    }
  }

  public override seek(ptsMs: number, nowMs: number = performance.now()): void {
    if (!this._info || !this._frameBuffer) return;

    const clamped = this.clampPts(ptsMs);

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

  public override tick(nowMs: number = performance.now()): boolean {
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

        this._audioPlayer?.pause?.();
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

  /**
   * Release backend, audio stream, and SDL texture.
   * Pass `{ destroySdl: false }` after `App.run()` returns (`SDL_Quit()` has
   * already destroyed renderer textures and the audio subsystem).
   */
  public override close(options?: CloseVideoOptions): void {
    this._backend.close();
    this._audioBuffer = null;
    this.releaseResources(options);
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