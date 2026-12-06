import { AudioFormat, WavChunkKind, WavPhase } from "../constant.ts";
import type { AudioSpec } from "../types.ts";

/**
 * The incremental RIFF walker — ONE parser, two drivers: `parseWav` feeds
 * a whole buffer, `streamWavInto` feeds read chunks through the same
 * state machine, so header edge cases (chunk headers straddling read
 * boundaries, odd-size padding) are tested once and hold for both.
 *
 * Strict subset, failing loud: `RIFF`/`WAVE` magic; `fmt ` (PCM 8/16/32,
 * float 32, extensible via sub-format GUID) must precede `data`; LIST /
 * fact / unknown chunks are skipped; truncated input throws at `finish()`.
 */
export interface WavEvents {
  /** The `fmt ` chunk, resolved (extensible sub-format included). */
  onFormat(spec: AudioSpec): void;
  /**
   * A slice of the `data` chunk. The slice is a VIEW into the parser's
   * carry buffer — valid only until the callback returns (consumers copy
   * or forward immediately, exactly what SDL_PutAudioStreamData does).
   */
  onData(chunk: Uint8Array): void;
}

const WAVE_HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;

export class WavChunkReader {
  private readonly events: WavEvents;
  private buffer: Uint8Array = new Uint8Array(0);
  private offset: number = 0;
  private phase: WavPhase = WavPhase.Riff;
  private chunkKind: WavChunkKind = WavChunkKind.Skip;
  private chunkRemaining = 0;
  private chunkSizeWasOdd = false;
  private fmtBytes: number[] = [];
  private sawFormat = false;
  private sawData = false;

  public constructor(events: WavEvents) {
    this.events = events;
  }

  /** Feed the next bytes from the source. */
  public push(chunk: Uint8Array): void {
    this.append(chunk);

    // One iteration must either consume bytes or complete a phase step;
    // if neither happened, we're out of input.
    for (;;) {
      const offsetBefore = this.offset;
      const phaseBefore = this.phase;

      switch (this.phase) {
        case WavPhase.Riff:
          if (!this.has(WAVE_HEADER_BYTES)) return;
          this.expectMagic();
          this.offset = WAVE_HEADER_BYTES;
          this.phase = WavPhase.Header;
          break;

        case WavPhase.Header: {
          if (!this.has(CHUNK_HEADER_BYTES)) return;

          const id = this.ascii(this.offset, 4);
          const size = this.u32(this.offset + 4);

          if (id === WavChunkKind.Fmt) {
            this.chunkKind = WavChunkKind.Fmt;
            this.fmtBytes = [];
          } else if (id === WavChunkKind.Data) {
            if (!this.sawFormat) {
              throw new Error("Malformed WAV: data chunk before fmt");
            }
            this.chunkKind = WavChunkKind.Data;
            this.sawData = true;
          } else {
            this.chunkKind = WavChunkKind.Skip;
          }

          this.offset += CHUNK_HEADER_BYTES;
          this.chunkRemaining = size;
          this.chunkSizeWasOdd = size % 2 === 1;

          if (size === 0) {
            // Zero-length chunk (no body, no pad byte).
            this.completeChunk();
          } else {
            this.phase = WavPhase.Body;
          }
          break;
        }

        case WavPhase.Body: {
          const available = this.buffer.length - this.offset;
          const take = Math.min(available, this.chunkRemaining);

          if (take === 0) return;

          const slice = this.buffer.subarray(this.offset, this.offset + take);
          this.offset += take;
          this.chunkRemaining -= take;

          if (this.chunkKind === WavChunkKind.Fmt) {
            for (const byte of slice) this.fmtBytes.push(byte);
          } else if (this.chunkKind === WavChunkKind.Data) {
            this.events.onData(slice);
          }

          if (this.chunkRemaining === 0) {
            if (this.chunkKind === WavChunkKind.Fmt) this.resolveFormat();
            this.completeChunk();
          }
          break;
        }

        case WavPhase.Pad:
          if (!this.has(1)) return;
          this.offset += 1;
          this.chunkSizeWasOdd = false;
          this.phase = WavPhase.Header;
          break;
      }

      if (this.offset === offsetBefore && this.phase === phaseBefore) {
        return;
      }
    }
  }

  /** End of source: everything must be complete and well-formed. */
  public finish(): void {
    const leftover = this.buffer.length - this.offset;

    if (leftover > 0 || this.chunkRemaining > 0) {
      throw new Error(
        `Truncated WAV: ${leftover} unparsed byte(s), ${this.chunkRemaining} left in chunk (phase "${this.phase}")`
      );
    }

    if (!this.sawFormat) throw new Error("WAV has no fmt chunk");
    if (!this.sawData) throw new Error("WAV has no data chunk");
  }

  // ———————————————————————————————————— internals

  private completeChunk(): void {
    this.phase = this.chunkSizeWasOdd ? WavPhase.Pad : WavPhase.Header;
    this.chunkSizeWasOdd = false;
  }

  private has(n: number): boolean {
    return this.buffer.length - this.offset >= n;
  }

  private append(chunk: Uint8Array): void {
    const remaining = this.buffer.length - this.offset;

    if (remaining === 0) {
      this.buffer = chunk;
      this.offset = 0;
      return;
    }

    const grown = new Uint8Array(remaining + chunk.length);
    grown.set(this.buffer.subarray(this.offset), 0);
    grown.set(chunk, remaining);
    this.buffer = grown;
    this.offset = 0;
  }

  private expectMagic(): void {
    const magic = this.ascii(0, 4);
    const wave = this.ascii(8, 4);

    if (magic !== "RIFF" || wave !== "WAVE") {
      throw new Error(`Not a WAV file: "${magic}…" / "${wave}…"`);
    }
  }

  private ascii(at: number, length: number): string {
    let out = "";

    for (let i = 0; i < length; i++) {
      out += String.fromCharCode(this.buffer[at + i]!);
    }

    return out;
  }

  private u32(at: number): number {
    return (
      (this.buffer[at]! |
        (this.buffer[at + 1]! << 8) |
        (this.buffer[at + 2]! << 16) |
        (this.buffer[at + 3]! << 24)) >>>
      0
    );
  }

  private resolveFormat(): void {
    const fmt = Uint8Array.from(this.fmtBytes);
    this.fmtBytes = [];

    if (fmt.length < 16) {
      throw new Error(`WAV fmt chunk too small: ${fmt.length} bytes`);
    }

    const view = new DataView(fmt.buffer, fmt.byteOffset, fmt.byteLength);
    let tag = view.getUint16(0, true);
    const channels = view.getUint16(2, true);
    const freq = view.getUint32(4, true);
    const bits = view.getUint16(14, true);

    // WAVE_FORMAT_EXTENSIBLE: the real tag is the SubFormat GUID's first
    // two bytes at offset 24.
    if (tag === 0xfffe) {
      if (fmt.length < 26 + 14) {
        throw new Error("WAV extensible fmt chunk truncated");
      }
      tag = view.getUint16(24, true);
    }

    let format: AudioFormat;

    if (tag === 1) {
      if (bits === 8) format = AudioFormat.U8;
      else if (bits === 16) format = AudioFormat.S16;
      else if (bits === 32) format = AudioFormat.S32;
      else {
        throw new Error(`Unsupported WAV encoding: PCM ${bits}-bit`);
      }
    } else if (tag === 3) {
      if (bits !== 32) {
        throw new Error(`Unsupported WAV encoding: IEEE float ${bits}-bit`);
      }
      format = AudioFormat.F32;
    } else {
      throw new Error(
        `Unsupported WAV format tag: ${tag} (compressed codecs need SDL_mixer)`
      );
    }

    if (channels === 0 || freq === 0) {
      throw new Error(
        `WAV fmt has zero channels (${channels}) or rate (${freq})`
      );
    }

    this.sawFormat = true;
    this.events.onFormat({ format, channels, freq });
  }
}
