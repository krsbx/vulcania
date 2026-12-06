# @vulcania/audio — push-model audio over SDL3 streams

Status: **landed** (2026-12-06 — phase 6 complete). The shape was set in the ROADMAP line:
_"SDL3 audio — push model over the already-bound SDL audio functions
(`SDL_AudioStream`); no `vulcania_audio_*` shim (zero C)."_

## Purpose

JS pushes PCM into an `SDL_AudioStream`; SDL's device thread drains it
internally in C and never calls back into JS. This is the deliberate
inverse of flying-pan's audio (miniaudio), which is a non-starter here
for two independent reasons:

1. **Thesis** — miniaudio is a compiled C dylib with its own build
   pipeline; the SDL3-family decision eliminated exactly that class of
   dependency (it is one of the named reasons SDL3 won — see
   `sdl3-vs-flying-pan` rationale in the rewrite docs history).
2. **FFI safety** — miniaudio is callback-driven: its device thread calls
   `ma_data_callback` _into_ JS across the FFI boundary, which
   `bun:ffi` / `node:ffi` cannot do safely. The same reason the codegen's
   no-callbacks filter excludes `SDL_OpenAudioDeviceStream`
   (tools/codegen/src/model/tables.ts:186-194 — `param "callback" is a
function pointer`).

Cost: **zero new bindings work**. Every needed function is already in the
generated tables. The package is a thin, fail-loud, pure-TS service over
them.

## Layering

- Fills the existing **`packages/audio`** stub (gpu-shaped package.json:
  `@vulcania/audio`, dep `"@vulcania/bindings": "workspace:*"`, build.ts
  with ESM+CJS, empty `src/index.ts`).
- Depends on `@vulcania/bindings` only, importing the wrapped lazyload
  surfaces (`import { sdl, SdlDefines } from "@vulcania/bindings"` —
  never `bun:ffi` / `node:ffi` directly, gpu precedent).
- **Not** in eslint `PURE_LAYERS` (it is a bindings consumer like gpu —
  no eslint change needed).
- Add `"packages/audio"` to the `bin/build.ts` series (after
  `"packages/bindings"`), root devDependency `"@vulcania/audio":
"workspace:*"`, `bun install` to link.

### Init ownership

App only initializes `SDL_INIT_VIDEO` today (app.ts:108) and
`SDL_Quit()`s last in `App.teardown()` (app.ts:234). Audio **self-inits**:
an idempotent module-level `ensureAudioSubsystem()` runs
`SDL_InitSubSystem(SdlDefines.SDL_INIT_AUDIO)` (bound, constants.ts:1556)
on first use. SDL3 subsystems are ref-counted and late-init is legal, so
this works standalone, in tests, and inside an App; `App.teardown()`'s
process-final `SDL_Quit()` owns teardown. The package never calls
`SDL_QuitSubSystem` itself.

## Ground facts (verified in the tree)

Bound wrapped signatures (packages/bindings/src/libraries/sdl/generated/
functions.ts):

```ts
SDL_InitSubSystem(opts: { flags: number }): boolean;
SDL_OpenAudioDevice(opts: { devid: number; spec: ArrayBufferView | ArrayBuffer | null }): number;
SDL_GetAudioDeviceFormat(opts: { devid: number; spec: ArrayBufferView | ArrayBuffer | null; sample_frames: ArrayBufferView | ArrayBuffer | null }): boolean;
SDL_CreateAudioStream(opts: { src_spec: ArrayBufferView | ArrayBuffer | null; dst_spec: ArrayBufferView | ArrayBuffer | null }): SDL_AudioStream | null;
SDL_BindAudioStream(opts: { devid: number; stream: SDL_AudioStream | null }): boolean;
SDL_UnbindAudioStream(opts: { stream: SDL_AudioStream | null }): void;
SDL_PutAudioStreamData(opts: { stream: SDL_AudioStream | null; buf: AnyPointer | null; len: number }): boolean;
SDL_GetAudioStreamQueued(opts: { stream: SDL_AudioStream | null }): number;
SDL_GetAudioStreamAvailable(opts: { stream: SDL_AudioStream | null }): number;
SDL_ClearAudioStream(opts: { stream: SDL_AudioStream | null }): boolean;
SDL_SetAudioStreamGain(opts: { stream: SDL_AudioStream | null; gain: number }): boolean;
SDL_PauseAudioDevice(opts: { devid: number }): boolean;
SDL_ResumeAudioDevice(opts: { devid: number }): boolean;
SDL_AudioDevicePaused(opts: { devid: number }): boolean;
SDL_CloseAudioDevice(opts: { devid: number }): void;
SDL_DestroyAudioStream(opts: { stream: SDL_AudioStream | null }): void;
```

- `SDL_AudioStream` is a branded opaque pointer; `SDL_AudioDeviceID` is a
  plain `number`; **`SDL_OpenAudioDevice` returns 0 on failure**.
- `SDL_AudioSpec` is caller-constructed memory — **12 bytes**:
  `int32 format; int32 channels; int32 freq` (SDL_audio.h:405). Written
  and read as three little-endian int32s.
- `SDL_PutAudioStreamData`'s `buf` accepts a JS `Uint8Array` directly
  (both FFI dialects pass ArrayBufferViews through pointer slots — the
  same JS-owned-buffer rule as gpu's `SDL_RenderGeometry` vertices,
  docs/FFI.md:104-106); `len` is BYTES.
- `SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK` is `0xFFFFFFFF` (SDL_audio.h:385)
  — a `#define`, **not** in `SdlDefines`, so the package carries the
  literal with that citation.
- `SDL_AUDIO_F32LE/S16LE/S32LE/U8` are in `SdlDefines` (constants.ts
  70-79: 33056 / 32784 / 32800 / 8).
- Error convention: fail loud with the sticky error —
  `if (!ok) throw new Error(\`SDL_x: ${sdl.SDL_GetError()}\`)`;
`SDL_ClearError()` before any fallback so throws name the real failure
  (CONVENTIONS.md:62-64).

## API surface (v1)

```ts
export class AudioPlayer {
  constructor(options: AudioPlayerOptions = {});

  /** Push PCM bytes (native to the player's requested format). */
  push(data: Uint8Array): void;
  /** Bytes currently queued on the device thread's stream. */
  get queued(): number;
  clear(): void;
  get gain(): number;
  set gain(value: number);
  pause(): void;
  resume(): void;
  get paused(): boolean;
  /** Idempotent: unbind → destroy stream → close device. */
  destroy(): void;
}

export function parseWav(bytes: Uint8Array): WavData;
export function streamWavInto(
  player: AudioPlayer,
  source: string | ReadableStream<Uint8Array>
): Promise<StreamStats>;
export function generateTone(options: {
  frequency: number;
  durationMs: number;
  sampleRate?: number;
  channels?: number;
  format?: AudioFormat;
  gain?: number;
}): Uint8Array;
```

`AudioPlayerOptions`: `format?` (default `AudioFormat.F32` — SDL's
native float), `channels?` (default 2), `sampleRate?` (default 48000),
`device?: number` (a specific `SDL_AudioDeviceID`; omitted = the default
playback device).

### `constant.ts` (complete content)

```ts
import { SdlDefines } from "@vulcania/bindings";

/**
 * Sample formats the player accepts — `SDL_AudioFormat` values,
 * little-endian. BE variants are not exposed: every target platform
 * (x64/arm64 on the three OSes) is little-endian and WAV's canonical
 * encodings are LE.
 */
export const AudioFormat = {
  /** 32-bit float — SDL's native sample format, the default. */
  F32: SdlDefines.SDL_AUDIO_F32LE, // 33056
  /** 16-bit signed int. */
  S16: SdlDefines.SDL_AUDIO_S16LE, // 32784
  /** 32-bit signed int. */
  S32: SdlDefines.SDL_AUDIO_S32LE, // 32800
  /** 8-bit unsigned. */
  U8: SdlDefines.SDL_AUDIO_U8, // 8
} as const;

export type AudioFormat = (typeof AudioFormat)[keyof typeof AudioFormat];

export const DEFAULT_SAMPLE_RATE = 48000;
export const DEFAULT_CHANNELS = 2;
export const DEFAULT_FORMAT: AudioFormat = AudioFormat.F32;

/**
 * SDL_AUDIO_DEVICE_DEFAULT_PLAYBACK (SDL_audio.h:385) — a #define, not a
 * scanned constant, so `SdlDefines` doesn't carry it and it lives here
 * verbatim.
 */
export const DEFAULT_PLAYBACK_DEVICE = 0xffffffff;
```

### `types.ts` (complete content — types only, no runtime code)

```ts
/**
 * A requested or resolved audio format. `format` is one of the
 * {@link AudioFormat} enum values (an `SDL_AudioFormat`); `freq` is the
 * sample rate in Hz.
 */
export interface AudioSpec {
  format: AudioFormat;
  channels: number;
  freq: number;
}

export interface AudioPlayerOptions {
  /** Sample format the JS side pushes. Default {@link AudioFormat.F32}. */
  format?: AudioFormat;
  /** Interleaved channel count. Default 2 (stereo). */
  channels?: number;
  /** Sample rate in Hz. Default 48000. */
  sampleRate?: number;
  /**
   * A specific SDL_AudioDeviceID to open. Omitted (or
   * {@link DEFAULT_PLAYBACK_DEVICE}) = the system default playback
   * device.
   */
  device?: number;
}

/** A parsed WAV: the PCM data chunk copied into JS memory + its format. */
export interface WavData {
  /** The raw `data` chunk bytes, native to {@link WavData.spec}. */
  data: Uint8Array;
  spec: AudioSpec;
}

/** What one `streamWavInto` run moved — for logs and progress UIs. */
export interface StreamStats {
  /** Payload bytes read from the source (headers included). */
  bytesStreamed: number;
  /** PCM bytes handed to the player via `push`. */
  bytesPushed: number;
  /** `bytesPushed / bytesPerFrame / spec.freq` — content seconds. */
  durationSeconds: number;
}
```

Types-file purity applies: `types.ts` carries no runtime code —
`AudioFormat` and the defaults are the `constant.ts` block above.

### Constructor sequence (each step fail-loud)

1. `ensureAudioSubsystem()`.
2. Resolve options against defaults.
3. `SDL_OpenAudioDevice({devid: device ?? DEFAULT_PLAYBACK_DEVICE, spec:
writeAudioSpec(requested)})` → `deviceId`; **0 = failure** → throw.
4. Query the device's actual format: `SDL_GetAudioDeviceFormat` with a
   12-byte spec buffer + an `Int32Array(1)` frames out-param → the
   device spec (kept as `readonly deviceSpec`, frames as `readonly
deviceSampleFrames` — the pacing unit).
5. `SDL_CreateAudioStream({src_spec: writeAudioSpec(requested),
dst_spec: deviceSpec})` — SDL converts our format into the device's.
   Null → fail-loud (destroy the half-built state first).
6. `SDL_BindAudioStream({devid: deviceId, stream})` — false → fail-loud
   (same half-built-state cleanup).

### Push + pacing

`push(data)` → `SDL_PutAudioStreamData({stream, buf: data, len:
data.byteLength})`; false → fail-loud. The queued-vs-device pacing idiom
(documented, not scheduled — v1 ships the number, app loops decide):

```ts
if (player.queued > player.deviceSampleFrames * bytesPerFrame * 3) {
  await frame; // drop below ~3 device buffers before pushing more
}
```

## Streaming large files (the memory story)

`SDL_PutAudioStreamData` **copies** into the stream's internal queue, so
the naive path holds up to three copies of long content at once: the file
bytes, the parsed PCM copy, and SDL's queued copy. A one-hour f32-stereo
set at 48 kHz is ~1.4 GB — that path OOMs. The fix is structural, because
the push model is _already_ a streaming architecture: `SDL_AudioStream`
is itself the streaming buffer, so nothing requires a one-shot push.
What the plan adds is a **paced pump**:

```
file → 64 KB chunked reads (node:fs open/read loop, or any
     → incremental RIFF parse (carry buffer for chunk headers
       straddling read boundaries)
     → player.push(chunk)
     → backpressure: while (queued > highWater) await sleep(10ms)
```

- **Memory is O(chunk + queue)** — a few hundred KB — regardless of file
  length. JS never holds the whole PCM; SDL's queue is bounded by the
  backpressure ceiling instead of the file size.
- `highWater = max(64 KB, deviceSampleFrames · bytesPerFrame · 3)` —
  keep ~3 device buffers queued; below that, read + parse + push the
  next chunk.
- `streamWavInto(player, source)` is the packaged form: `source` is a
  path (opened with `node:fs/promises` — both runtimes implement it) or
  any `ReadableStream<Uint8Array>` (Bun file streams, fetch bodies,
  decoders). Returns `StreamStats {bytesStreamed, framesPushed,
durationSeconds}`.
- `parseWav` stays for small clips (SFX/UI sounds, test fixtures) where
  whole-buffer is the simpler, synchronous right answer.
- Why not SDL-side streaming (`SDL_IOStream` RWops with JS callbacks)?
  That is SDL _pulling from_ JS — the device thread calling into JS
  across the FFI, exactly the direction the no-callbacks filter exists
  to prevent. The JS-side pump is therefore not just a viable option but
  the **only** streaming shape available, and it is sufficient: the
  device drains in realtime, so a 10 ms-poll pump always keeps up.

Two API notes fall out of this: `push()` is synchronous by contract
(it copies into the queue and returns) — pushing whole files through it
re-creates the unbounded SDL queue, so file playback always goes through
`streamWavInto`; and multiple sources can pump into one player
sequentially (a queue of tracks) since the stream converts between
formats.

## File layout

| File            | Contents                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `constant.ts`   | `AudioFormat` const-object enum over the `SdlDefines.SDL_AUDIO_*LE` values; `DEFAULT_SAMPLE_RATE = 48000`, `DEFAULT_CHANNELS = 2`, `DEFAULT_FORMAT = F32`, `DEFAULT_PLAYBACK_DEVICE = 0xffffffff` |
| `types.ts`      | `AudioSpec`, `AudioPlayerOptions`, `WavData`, `StreamStats` — types only (purity rule)                                                                                                            |
| `spec.ts`       | `writeAudioSpec` / `readAudioSpec` — the 12-byte `SDL_AudioSpec` DataView codec, byte-layout test pinned                                                                                          |
| `subsystem.ts`  | `ensureAudioSubsystem()` — idempotent `SDL_InitSubSystem(SDL_INIT_AUDIO)`                                                                                                                         |
| `player.ts`     | the `AudioPlayer` class                                                                                                                                                                           |
| `wav.ts`        | `parseWav` — pure-TS RIFF parser (whole-buffer, small clips)                                                                                                                                      |
| `wav-stream.ts` | `streamWavInto` — chunked incremental RIFF parse + paced push pump (carry-buffer chunk walker shared with `wav.ts`)                                                                               |
| `tone.ts`       | `generateTone` — pure-TS sine interleaver                                                                                                                                                         |
| `index.ts`      | barrel                                                                                                                                                                                            |

## WAV scope decision

**Pure-TS RIFF parser**, not `SDL_LoadWAV_IO` — that function's
`audio_buf` out-param writes a raw pointer _into_ an ArrayBuffer;
recovering it needs address-size assumptions plus a cast into the
branded pointer type. A RIFF walk is ~80 lines, fully headless-testable,
zero FFI.

`parseWav` subset: `RIFF`/`WAVE` magic; chunk walk from offset 12 (id +
u32 LE size, odd-chunk padding); `fmt ` (tags 1 = PCM int, 3 = IEEE
float, 0xFFFE extensible → sub-format GUID's first two bytes); `data`
(copied into a JS `Uint8Array`); LIST/fact skipped; errors fail loud
naming the cause (bad magic, truncated chunk, unsupported codec tag).
`streamWavInto` reuses the same walk incrementally — the chunk walker is
one module with two drivers (whole-buffer and carry-buffer streaming), so
header edge cases are tested once.

`SDL_LoadWAV_IO` (bound) and SDL3_mixer's `MIX_CreateAudioDecoder`
(bound, the new 87-function `MIX_*` API — no legacy `Mix_*`) are the
**later** path for compressed formats (ogg/mp3/flac). SDL_mixer stays
harvested-out of packed apps unless an app actually references `MIX_*`.

## generateTone

Pure TS: `sampleFrames = ceil(sampleRate · durationMs/1000)`, interleaved
channels, `sin(2π · frequency · frame / sampleRate) · gain`. Per-format
writers: f32 (`setFloat32`), s16 (`setInt16`, ×32767), s32 (×2147483647),
u8 (128 + 127·x). Default gain 0.4. Used by the example, the device-gated
test, and useful to apps as a primitive.

## Testing

- **Pure tests (always run, headless)** — `spec.test.ts`: exact 12-byte
  layout for `{F32, 2, 48000}` + round-trip per format; `tone` math
  (byte length per format, first sample ≈ 0, peak ≤ gain, u8 straddles
  128); `wav.test.ts`: canonical 16-bit WAV built by a local helper →
  exact spec + bytes, float tag → F32, extensible tag, LIST-chunk skip,
  and the error cases (bad magic, truncated chunk, unsupported codec);
  `wav-stream.test.ts`: feed a whole WAV **byte-by-byte** (1-byte reads —
  the ultimate chunk-boundary straddle) through the streaming walker and
  assert the collected PCM chunks concatenate to `parseWav`'s output, plus
  a multi-KB-chunk run and a truncation error mid-stream. All parser
  edge cases are exercised headless because the walker is shared between
  `parseWav` and `streamWavInto`.
- **Device-gated tests** (gpu renderer.test.ts precedent: module-top
  probe + `test.skipIf`) — `player.test.ts`: probe = `ensureAudioSubsystem()`
  - a throwaway `new AudioPlayer()` in try/catch; skip when it fails
    (headless CI has no audio device). Cases: ctor succeeds; push →
    `queued > 0`; `clear()` → 0; gain setter; `pause`/`paused`/`resume`;
    `destroy()` twice no-throw; two players coexist; `streamWavInto` on a
    generated ~10 MB WAV completes with `framesPushed` matching the
    source length (and returns only after the queue drains below
    highWater at EOF). `afterAll` →
    `SDL_Quit()` (mirror gpu's cleanup).

## Example

Dashboard Controls section: a **Play tone** Button whose handler
constructs the player lazily on first click and pushes a generated
440 Hz tone:

```ts
tonePlayer ??= new AudioPlayer();
tonePlayer.clear();
tonePlayer.push(generateTone({ frequency: 440, durationMs: 250 }));
```

File playback in an app is the streaming one-liner:

```ts
await streamWavInto(player, "./assets/theme.wav"); // paced, bounded memory
```

Lazy construction keeps headless CI selftests safe — nothing touches
audio unless clicked (CI has no audio device).

## Doc touchpoints on landing

- `docs/ROADMAP.md` — the phase 6 audio line becomes `[x]` with the
  landed description.
- `docs/PLATFORM.md` — the `SDL_OpenAudioDeviceStream` line (:8-10) is
  stale (that function is excluded); rewrite to the actual path
  (`SDL_OpenAudioDevice` + `SDL_AudioStream`). The mixer note (:136-137)
  becomes "the future decoded-format path".
- `docs/ARCHITECTURE.md` — package tree entry, layering row
  (`audio` → `bindings`), and "Planned packages" trimmed (audio no
  longer `platform`'s job).
- `docs/FFI.md` — the "Audio later: the callback thread lives inside
  SDL3_mixer" line (:113-115) → pointer to `@vulcania/audio`.
- This file's Status flips to **landed**.

## Implementation order

1. `constant.ts` + `types.ts` (enum, defaults, types).
2. `spec.ts` codec + byte-layout test.
3. `subsystem.ts`.
4. `player.ts` (ctor sequence, push/pacing, gain, pause, destroy).
5. The RIFF chunk walker (`wav.ts` — shared whole-buffer + carry-buffer
   drivers) + parser tests including the byte-by-byte straddle run.
6. `wav-stream.ts` (`streamWavInto` + backpressure pump).
7. `tone.ts`.
8. Barrel; plumbing (`bin/build.ts`, root devDep, `bun install`).
9. Dashboard Play-tone button.
10. Device-gated `player.test.ts` incl. the streamed ~10 MB run; full
    verification: build → typecheck → lint → `bun test` → both-runtime
    dashboard selftest → manual tone click + manual streamed-file check.
11. Doc touchpoints above; this file's Status → landed.

Verification bar: `bun run build` (audio dist in the series), typecheck,
lint, full `bun test`, both-runtime dashboard selftest green with the
audio path untouched by headless runs, and a manual tone on real
speakers.
