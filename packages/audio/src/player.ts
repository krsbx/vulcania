import { sdl, type SdlSymbols } from "@vulcania/bindings";
import {
  AudioFormat,
  DEFAULT_CHANNELS,
  DEFAULT_FORMAT,
  DEFAULT_PLAYBACK_DEVICE,
  DEFAULT_SAMPLE_RATE,
} from "./constant.ts";
import { bytesPerFrame, readAudioSpec, writeAudioSpec } from "./spec.ts";
import { ensureAudioSubsystem } from "./subsystem.ts";
import type { AudioPlayerOptions, AudioSpec } from "./types.ts";

/** The opaque SDL_AudioStream handle, derived from the generated surface. */
type AudioStreamHandle = NonNullable<
  ReturnType<SdlSymbols["SDL_CreateAudioStream"]>
>;

/**
 * Push-model playback over one SDL audio device + stream: JS pushes PCM
 * (`push`) into an SDL_AudioStream; SDL's device thread drains it in C and
 * never calls back into JS. The device and stream are built once in the
 * constructor — `format` / `channels` / `sampleRate` / `device` are fixed
 * at open time (changing them means constructing a new player); `gain`
 * applies live.
 */
export class AudioPlayer {
  private _requested: AudioSpec;
  private _deviceId: number;
  private _stream: AudioStreamHandle | null;
  private _deviceSpec: AudioSpec;
  private _deviceSampleFrames: number;
  private _gain: number;
  private _destroyed: boolean;

  public constructor(options: AudioPlayerOptions = {}) {
    ensureAudioSubsystem();

    this._requested = {
      format: options.format ?? DEFAULT_FORMAT,
      channels: options.channels ?? DEFAULT_CHANNELS,
      freq: options.sampleRate ?? DEFAULT_SAMPLE_RATE,
    };
    this._gain = 1;
    this._destroyed = false;

    // 1. Open the device (SDL converts nothing here — the spec we pass is
    //    what we'd LIKE; the stream below converts to what we GOT).
    this._deviceId = sdl.SDL_OpenAudioDevice({
      devid: options.device ?? DEFAULT_PLAYBACK_DEVICE,
      spec: writeAudioSpec(this._requested),
    });

    if (this._deviceId === 0) {
      throw new Error(`SDL_OpenAudioDevice: ${sdl.SDL_GetError()}`);
    }

    // 2. Query the device's actual format + buffer size (pacing unit).
    const deviceSpecBuffer = new Uint8Array(12);
    const sampleFrames = new Int32Array(1);

    if (
      !sdl.SDL_GetAudioDeviceFormat({
        devid: this._deviceId,
        spec: deviceSpecBuffer,
        sample_frames: sampleFrames,
      })
    ) {
      const error = sdl.SDL_GetError();
      this.disposeDevice();
      throw new Error(`SDL_GetAudioDeviceFormat: ${error}`);
    }

    this._deviceSpec = readAudioSpec(deviceSpecBuffer);
    this._deviceSampleFrames = sampleFrames[0] ?? 0;

    // 3. The converting stream: our requested format in, device format out.
    this._stream = sdl.SDL_CreateAudioStream({
      src_spec: writeAudioSpec(this._requested),
      dst_spec: deviceSpecBuffer,
    });

    if (this._stream === null) {
      const error = sdl.SDL_GetError();
      this.disposeDevice();
      throw new Error(`SDL_CreateAudioStream: ${error}`);
    }

    // 4. Bind it so the device starts draining.
    if (
      !sdl.SDL_BindAudioStream({ devid: this._deviceId, stream: this._stream })
    ) {
      const error = sdl.SDL_GetError();
      this.disposeStream();
      this.disposeDevice();
      throw new Error(`SDL_BindAudioStream: ${error}`);
    }
  }

  /** The format JS pushes (what you passed as options, not the device's). */
  public get format(): AudioFormat {
    return this._requested.format;
  }

  public get channels(): number {
    return this._requested.channels;
  }

  public get sampleRate(): number {
    return this._requested.freq;
  }

  /** The opened device's actual playback format. */
  public get deviceSpec(): AudioSpec {
    return this._deviceSpec;
  }

  /** Device buffer size in sample-frames — the pacing unit. */
  public get deviceSampleFrames(): number {
    return this._deviceSampleFrames;
  }

  /** Bytes per interleaved frame of the format JS pushes. */
  public get bytesPerFrame(): number {
    return bytesPerFrame(this._requested);
  }

  /**
   * Queue bytes currently buffered inside SDL, waiting for the device
   * thread. Backpressure idiom: keep this below ~3×
   * `deviceSampleFrames · bytesPerFrame(deviceSpec)` for realtime pacing.
   */
  public get queued(): number {
    this.assertAlive();

    return sdl.SDL_GetAudioStreamQueued({ stream: this._stream });
  }

  /** Push PCM bytes (in the requested format) onto the stream. */
  public push(data: Uint8Array): void {
    this.assertAlive();

    if (data.length === 0) return;

    const success = sdl.SDL_PutAudioStreamData({
      stream: this._stream,
      buf: data,
      len: data.byteLength,
    });

    if (success) return;

    throw new Error(`SDL_PutAudioStreamData: ${sdl.SDL_GetError()}`);
  }

  /** Drop everything queued — the device keeps playing silence. */
  public clear(): void {
    this.assertAlive();

    const success = sdl.SDL_ClearAudioStream({ stream: this._stream });

    if (success) return;

    throw new Error(`SDL_ClearAudioStream: ${sdl.SDL_GetError()}`);
  }

  /** Linear gain multiplier (1 = unity). Applies immediately. */
  public get gain(): number {
    return this._gain;
  }

  public set gain(value: number) {
    this.assertAlive();

    const success = sdl.SDL_SetAudioStreamGain({
      stream: this._stream,
      gain: value,
    });

    if (!success) {
      throw new Error(`SDL_SetAudioStreamGain: ${sdl.SDL_GetError()}`);
    }

    this._gain = value;
  }

  public pause(): void {
    this.assertAlive();

    const success = sdl.SDL_PauseAudioDevice({ devid: this._deviceId });

    if (success) return;

    throw new Error(`SDL_PauseAudioDevice: ${sdl.SDL_GetError()}`);
  }

  public resume(): void {
    this.assertAlive();

    const success = sdl.SDL_ResumeAudioDevice({ devid: this._deviceId });

    if (success) return;

    throw new Error(`SDL_ResumeAudioDevice: ${sdl.SDL_GetError()}`);
  }

  public get paused(): boolean {
    this.assertAlive();

    return sdl.SDL_AudioDevicePaused({ devid: this._deviceId });
  }

  /** Idempotent: unbind → destroy stream → close device. */
  public destroy(): void {
    if (this._destroyed) return;

    this._destroyed = true;
    this.disposeStream();
    this.disposeDevice();
  }

  private assertAlive(): void {
    if (!this._destroyed) return;

    throw new Error("AudioPlayer destroyed");
  }

  private disposeStream(): void {
    if (this._stream === null) return;

    sdl.SDL_UnbindAudioStream({ stream: this._stream });
    sdl.SDL_DestroyAudioStream({ stream: this._stream });
    this._stream = null;
  }

  private disposeDevice(): void {
    if (this._deviceId === 0) return;

    sdl.SDL_CloseAudioDevice({ devid: this._deviceId });
    this._deviceId = 0;
  }
}
