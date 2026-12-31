/**
 * WebMVideoBackend — thin VideoBackend adapter over the wrapped `video`
 * object-param surface (matching @vulcania/bindings' `sdl` / `ttf` style).
 */
import { video } from "../bindings/index.ts";
import {
  VideoErrorCode,
  type VideoPixelFormat,
  VideoReadStatus,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type { VulcaniaVideo } from "../generated/types.ts";
import type { VideoBackend, VideoInfo, VideoReadResult } from "../types.ts";

export class WebMVideoBackend implements VideoBackend {
  public readonly name = "webm-av1-opus";

  private _handle: VulcaniaVideo | null = null;
  private readonly _ptsOut = new Float64Array(1);
  private readonly _bytesOut = new Int32Array(1);

  public open(path: string): VideoInfo {
    this.close();

    const handle = video.vvid_open({ path });

    if (!handle) {
      throw new VideoError(
        VideoErrorCode.OpenFailed,
        video.vvid_last_error() || "vvid_open failed"
      );
    }

    this._handle = handle;

    const durationRaw = video.vvid_duration_ms({ v: handle });

    return {
      width: video.vvid_width({ v: handle }),
      height: video.vvid_height({ v: handle }),
      pixelFormat: video.vvid_pixel_format({ v: handle }) as VideoPixelFormat,
      durationMs: durationRaw >= 0 ? durationRaw : null,
      hasAudio: video.vvid_has_audio({ v: handle }) !== 0,
      audioSampleRate: video.vvid_audio_sample_rate({ v: handle }),
      audioChannels: video.vvid_audio_channels({ v: handle }),
    };
  }

  public readVideo(dst: Uint8Array): VideoReadResult {
    if (!this._handle) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        "WebMVideoBackend.readVideo called before open()"
      );
    }

    const status = video.vvid_read_video({
      v: this._handle,
      dst,
      dst_capacity: dst.byteLength,
      out_pts_ms: this._ptsOut,
      out_bytes: this._bytesOut,
    }) as VideoReadStatus;

    if (status === VideoReadStatus.Error) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        video.vvid_last_error() || "vvid_read_video failed"
      );
    }

    return {
      status,
      ptsMs: this._ptsOut[0] ?? 0,
      bytes: this._bytesOut[0] ?? 0,
    };
  }

  public readAudio(dstPcm: Uint8Array): VideoReadResult {
    if (!this._handle) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        "WebMVideoBackend.readAudio called before open()"
      );
    }

    const status = video.vvid_read_audio({
      v: this._handle,
      dst_pcm: dstPcm,
      dst_capacity: dstPcm.byteLength,
      out_pts_ms: this._ptsOut,
      out_bytes: this._bytesOut,
    }) as VideoReadStatus;

    if (status === VideoReadStatus.Error) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        video.vvid_last_error() || "vvid_read_audio failed"
      );
    }

    return {
      status,
      ptsMs: this._ptsOut[0] ?? 0,
      bytes: this._bytesOut[0] ?? 0,
    };
  }

  public seek(ptsMs: number): void {
    if (!this._handle) return;

    const status = video.vvid_seek({ v: this._handle, pts_ms: ptsMs });

    if (status !== VideoReadStatus.Ok) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        video.vvid_last_error() || "vvid_seek failed"
      );
    }
  }

  public close(): void {
    if (!this._handle) return;

    video.vvid_close({ v: this._handle });

    this._handle = null;
  }
}
