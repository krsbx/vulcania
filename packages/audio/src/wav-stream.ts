import { sdl } from "@vulcania/bindings";
import type { AudioPlayer } from "./player.ts";
import { bytesPerFrame, writeAudioSpec } from "./spec.ts";
import type { AudioStreamHandle, StreamStats } from "./types.ts";
import { WavChunkReader } from "./wav/index.ts";

/** Read-chunk size for file sources. */
const READ_CHUNK_BYTES = 64 * 1024;
/** Per-iteration cap on the conversion drain (keeps push sizes sane). */
const DRAIN_CAP_BYTES = 256 * 1024;
/** Backpressure poll interval — the device drains in realtime, so this
 * always keeps up while bounding memory to the ceiling below. */
const DRAIN_POLL_MS = 10;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Stream a WAV file (or any byte stream) into a player with bounded
 * memory: chunked reads → incremental RIFF parse → a temporary SDL
 * conversion stream (WAV format → the player's requested format) →
 * `player.push`, paced against `player.queued` so neither the JS side nor
 * SDL's queue ever holds the whole file.
 *
 * The player's own stream converts requested → device, so the chain is
 * WAV → (temp stream) → requested → (player stream) → device.
 */
export async function streamWav(
  player: AudioPlayer,
  source: string | ReadableStream<Uint8Array>
): Promise<StreamStats> {
  // Never hold more than ~3 device buffers + one read chunk in SDL's queue.
  const highWater = Math.max(
    READ_CHUNK_BYTES,
    player.deviceSampleFrames * bytesPerFrame(player.deviceSpec) * 3
  );

  let bytesStreamed = 0;
  let bytesPushed = 0;
  let converter: AudioStreamHandle | null = null;
  let sourceFrameBytes = 0;
  /** Sub-frame tail from the last chunk — SDL only accepts whole frames. */
  let carry: Uint8Array = new Uint8Array(0);
  let failed: unknown = null;

  const parser = new WavChunkReader({
    onFormat: (spec) => {
      sourceFrameBytes = bytesPerFrame(spec);

      // The player's format is fixed at its construction; the WAV's format
      // is whatever the file says — SDL converts between the two.
      converter = sdl.SDL_CreateAudioStream({
        src_spec: writeAudioSpec(spec),
        dst_spec: writeAudioSpec({
          format: player.format,
          channels: player.channels,
          freq: player.sampleRate,
        }),
      });

      if (converter === null) {
        throw new Error(`SDL_CreateAudioStream: ${sdl.SDL_GetError()}`);
      }
    },
    onData: (chunk) => {
      if (converter === null) {
        throw new Error("WAV data chunk arrived before fmt");
      }

      // Frame-align: combine the sub-frame carry with this chunk and only
      // push whole source frames; the tiny remainder rides to the next one.
      const combined = new Uint8Array(carry.length + chunk.length);
      combined.set(carry, 0);
      combined.set(chunk, carry.length);

      const wholeFrames = Math.floor(combined.length / sourceFrameBytes);
      const usable = wholeFrames * sourceFrameBytes;
      carry = combined.slice(usable);

      if (usable === 0) return;

      const aligned = combined.subarray(0, usable);

      if (
        !sdl.SDL_PutAudioStreamData({
          stream: converter,
          buf: aligned,
          len: aligned.byteLength,
        })
      ) {
        throw new Error(`SDL_PutAudioStreamData: ${sdl.SDL_GetError()}`);
      }

      // Drain whatever the conversion produced, capped per iteration.
      for (;;) {
        const available = sdl.SDL_GetAudioStreamAvailable({
          stream: converter,
        });

        if (available <= 0) break;

        const take = Math.min(available, DRAIN_CAP_BYTES);
        const scratch = new Uint8Array(take);
        const read = sdl.SDL_GetAudioStreamData({
          stream: converter,
          buf: scratch,
          len: take,
        });

        if (read <= 0) break;

        player.push(scratch.subarray(0, read));
        bytesPushed += read;
      }
    },
  });

  try {
    // String source: chunked file reads (node:fs — both runtimes). Any
    // other ReadableStream (Bun file streams, decoders) is used directly.
    if (typeof source === "string") {
      const { createReadStream } = await import("node:fs");
      const file = createReadStream(source, {
        highWaterMark: READ_CHUNK_BYTES,
      });

      try {
        for await (const chunk of file) {
          const bytes = chunk as Uint8Array;
          bytesStreamed += bytes.byteLength;

          while (player.queued > highWater) await sleep(DRAIN_POLL_MS);

          parser.push(bytes);
        }
      } finally {
        file.destroy();
      }
    } else {
      for await (const chunk of source) {
        bytesStreamed += chunk.byteLength;

        while (player.queued > highWater) await sleep(DRAIN_POLL_MS);

        parser.push(chunk);
      }
    }

    parser.finish();

    // A sub-frame tail at EOF means the data chunk was truncated mid-frame.
    if (carry.length > 0) {
      throw new Error(
        `Truncated WAV: ${carry.length} trailing byte(s) (partial sample frame)`
      );
    }
  } catch (error) {
    failed = error;
  } finally {
    if (converter !== null) sdl.SDL_DestroyAudioStream({ stream: converter });
  }

  if (failed !== null) {
    throw failed;
  }

  const bytesPerFrameRequested = bytesPerFrame({
    format: player.format,
    channels: player.channels,
    freq: player.sampleRate,
  });

  return {
    bytesStreamed,
    bytesPushed,
    durationSeconds:
      bytesPerFrameRequested > 0
        ? bytesPushed / bytesPerFrameRequested / player.sampleRate
        : 0,
  };
}
