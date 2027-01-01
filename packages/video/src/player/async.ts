/**
 * AsyncVideoPlayer — off-main-thread WebM/AV1/Opus player backed by the
 * @vulcania/video worker. Demux/decode runs in the worker with bounded
 * prefetch queues so `tick()` stays synchronous inside `Custom.paint()`,
 * while SDL3 texture uploads stay on the main thread.
 */
import { VideoReadStatus, VideoState } from "../enums.ts";
import type {
  CloseVideoOptions,
  VideoInfo,
  VideoPlayerOptions,
} from "../types.ts";
import {
  closeVideoAsync,
  openVideoAsync,
  readAudioChunkAsync,
  readVideoFrameAsync,
  seekVideoAsync,
  type VideoFramePayload,
} from "../workers/index.ts";
import {
  AUDIO_CHUNK_BYTES,
  BaseVideoPlayer,
  DEFAULT_AUDIO_PREBUFFER_MS,
} from "./base.ts";

const MAX_PREFETCH_VIDEO = 3;
const MAX_PREFETCH_AUDIO = 6;

export class AsyncVideoPlayer extends BaseVideoPlayer {
  public readonly backendName = "webm-av1-opus-worker";

  private _videoEof = false;
  private _videoInFlight = false;
  private _audioInFlight = false;
  private _generation = 0;
  private readonly _videoQueue: VideoFramePayload[] = [];
  private readonly _audioQueue: VideoFramePayload[] = [];

  public constructor(options: Omit<VideoPlayerOptions, "backend"> = {}) {
    super(options);
  }

  public override async open(path: string): Promise<VideoInfo> {
    this.close();
    this._lastError = null;
    const gen = this._generation;

    try {
      const info = await openVideoAsync(path);
      this.initStream(info);
      this._videoEof = false;

      const first = await readVideoFrameAsync(this._frameBuffer!.byteLength);
      if (gen === this._generation && first.status === VideoReadStatus.Ok) {
        this._frameBuffer!.set(first.data);
        this._currentPtsMs = first.ptsMs;
        this._pendingVideoPtsMs = null;
        this._textureDirty = true;
      }

      this._state = VideoState.Paused;
      this.refillVideo();
      this.refillAudio();
      return info;
    } catch (err) {
      this.recordOpenError(err);
    }
  }

  public override seek(ptsMs: number, nowMs: number = performance.now()): void {
    if (!this._info || !this._frameBuffer) return;

    const clamped = this.clampPts(ptsMs);

    this.resetQueues();
    this._audioEof = !this._info.hasAudio;
    this._audioPlayer?.clear?.();
    this._pendingVideoPtsMs = null;
    this._clockAnchorWallMs = nowMs;
    this._clockAnchorPtsMs = clamped;
    this._currentPtsMs = clamped;

    const gen = this._generation;
    void seekVideoAsync(clamped).then(() => {
      if (gen !== this._generation) return;
      this.refillVideo();
      this.refillAudio();
    });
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

    while (this._audioPlayer && this._audioQueue.length > 0) {
      const nextAudio = this._audioQueue[0]!;
      if (nextAudio.ptsMs > targetPtsMs + DEFAULT_AUDIO_PREBUFFER_MS) break;
      this._audioQueue.shift();
      if (nextAudio.bytes > 0) {
        this._audioPlayer.push(nextAudio.data);
      }
    }

    let updated = false;
    while (this._videoQueue.length > 0) {
      const nextFrame = this._videoQueue[0]!;
      if (this._pendingVideoPtsMs !== null && nextFrame.ptsMs > targetPtsMs) {
        break;
      }
      this._videoQueue.shift();
      this._frameBuffer.set(nextFrame.data);
      this._currentPtsMs = nextFrame.ptsMs;
      this._pendingVideoPtsMs = nextFrame.ptsMs;
      this._textureDirty = true;
      updated = true;

      if (nextFrame.ptsMs >= targetPtsMs) break;
    }

    if (this._videoEof && this._videoQueue.length === 0) {
      if (this._loop) {
        this.seek(0, nowMs);
        return true;
      }
      this._audioPlayer?.pause?.();
      this._state = VideoState.Ended;
      return updated;
    }

    this.refillVideo();
    this.refillAudio();
    return updated;
  }

  public override close(options?: CloseVideoOptions): void {
    this.resetQueues();
    if (this._info) {
      void closeVideoAsync();
    }
    this.releaseResources(options);
  }

  private resetQueues(): void {
    this._generation += 1;
    this._videoQueue.length = 0;
    this._audioQueue.length = 0;
    this._videoEof = false;
    this._videoInFlight = false;
    this._audioInFlight = false;
  }

  private refillVideo(): void {
    if (
      !this._info ||
      !this._frameBuffer ||
      this._videoEof ||
      this._videoInFlight ||
      this._videoQueue.length >= MAX_PREFETCH_VIDEO
    ) {
      return;
    }

    this._videoInFlight = true;
    const gen = this._generation;
    const capacity = this._frameBuffer.byteLength;

    void readVideoFrameAsync(capacity).then(
      (payload) => {
        if (gen !== this._generation) return;
        this._videoInFlight = false;
        if (payload.status === VideoReadStatus.Eof) {
          this._videoEof = true;
          return;
        }
        this._videoQueue.push(payload);
        this.refillVideo();
      },
      () => {
        if (gen !== this._generation) return;
        this._videoInFlight = false;
      }
    );
  }

  private refillAudio(): void {
    if (
      !this._audioPlayer ||
      this._audioEof ||
      this._audioInFlight ||
      this._audioQueue.length >= MAX_PREFETCH_AUDIO
    ) {
      return;
    }

    this._audioInFlight = true;
    const gen = this._generation;

    void readAudioChunkAsync(AUDIO_CHUNK_BYTES).then(
      (payload) => {
        if (gen !== this._generation) return;
        this._audioInFlight = false;
        if (payload.status === VideoReadStatus.Eof) {
          this._audioEof = true;
          return;
        }
        this._audioQueue.push(payload);
        this.refillAudio();
      },
      () => {
        if (gen !== this._generation) return;
        this._audioInFlight = false;
      }
    );
  }
}