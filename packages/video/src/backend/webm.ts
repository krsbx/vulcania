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

    const handle = video.VVID_Open({ path });

    if (!handle) {
      throw new VideoError(
        VideoErrorCode.OpenFailed,
        video.VVID_LastError() || "VVID_Open failed"
      );
    }

    this._handle = handle;

    const durationRaw = video.VVID_DurationMs({ v: handle });

    return {
      width: video.VVID_Width({ v: handle }),
      height: video.VVID_Height({ v: handle }),
      pixelFormat: video.VVID_PixelFormat({ v: handle }) as VideoPixelFormat,
      durationMs: durationRaw >= 0 ? durationRaw : null,
      hasAudio: video.VVID_HasAudio({ v: handle }) !== 0,
      audioSampleRate: video.VVID_AudioSampleRate({ v: handle }),
      audioChannels: video.VVID_AudioChannels({ v: handle }),
    };
  }

  public readVideo(dst: Uint8Array): VideoReadResult {
    if (!this._handle) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        "WebMVideoBackend.readVideo called before open()"
      );
    }

    const status = video.VVID_ReadVideo({
      v: this._handle,
      dst,
      dst_capacity: dst.byteLength,
      out_pts_ms: this._ptsOut,
      out_bytes: this._bytesOut,
    }) as VideoReadStatus;

    if (status === VideoReadStatus.Error) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        video.VVID_LastError() || "VVID_ReadVideo failed"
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

    const status = video.VVID_ReadAudio({
      v: this._handle,
      dst_pcm: dstPcm,
      dst_capacity: dstPcm.byteLength,
      out_pts_ms: this._ptsOut,
      out_bytes: this._bytesOut,
    }) as VideoReadStatus;

    if (status === VideoReadStatus.Error) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        video.VVID_LastError() || "VVID_ReadAudio failed"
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

    const status = video.VVID_Seek({ v: this._handle, pts_ms: ptsMs });

    if (status !== VideoReadStatus.Ok) {
      throw new VideoError(
        VideoErrorCode.DecodeError,
        video.VVID_LastError() || "VVID_Seek failed"
      );
    }
  }

  public close(): void {
    if (!this._handle) return;

    video.VVID_Close({ v: this._handle });

    this._handle = null;
  }
}
