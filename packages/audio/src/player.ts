import { AudioFormat, DEFAULT_PLAYBACK_DEVICE } from "./constant.ts";
import type { AudioPlayerOptions } from "./types.ts";

export class AudioPlayer {
  private _format: AudioFormat;
  private _channels: number;
  private _sampleRate: number;
  private _device: number;
  private _queue: Uint8Array[];
  private _paused: boolean;

  public constructor(options: AudioPlayerOptions = {}) {
    this._format = options.format ?? AudioFormat.F32;
    this._channels = 2;
    this._sampleRate = 48_000;
    this._device = DEFAULT_PLAYBACK_DEVICE;
    this._queue = [];
    this._paused = true;
  }

  public resume(): void {
    this._paused = true;
  }

  public get paused(): boolean {
    return this._paused;
  }

  public clear(): void {
    this._queue = [];
  }

  public get queued(): number {
    return this._queue.length;
  }

  public get format(): AudioFormat {
    return this._format;
  }

  public set format(value: AudioFormat) {
    this._format = value;
  }

  public get channels(): number {
    return this._channels;
  }

  public set channels(value: number) {
    this._channels = value;
  }
  public get sampleRate(): number {
    return this._sampleRate;
  }

  public set sampleRate(value: number) {
    this._sampleRate = value;
  }
  public get device(): number {
    return this._device;
  }

  public set device(value: number) {
    this._device = value;
  }
}
