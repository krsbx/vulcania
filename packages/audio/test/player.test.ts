import { sdl } from "@vulcania/bindings";
import { afterAll, describe, expect, test } from "bun:test";
import { AudioPlayer, generateTone, streamWavInto } from "../src/index.ts";
import { ensureAudioSubsystem } from "../src/subsystem.ts";
import { buildWav, WavEncoding } from "./helpers.ts";

// Device gate (gpu renderer.test.ts precedent): a module-top probe —
// headless CI has no audio device, so everything below skips there.
let probe: AudioPlayer | null = null;

try {
  ensureAudioSubsystem();
  probe = new AudioPlayer();
} catch {
  probe = null;
}

afterAll(() => {
  probe?.destroy();
  sdl.SDL_Quit();
});

describe("AudioPlayer", () => {
  test.skipIf(!probe)("opens a device + converting stream", () => {
    const player = new AudioPlayer();

    expect(player.sampleRate).toBe(48000);
    expect(player.channels).toBe(2);
    // The device's real format is whatever SDL reports, but it exists.
    expect(player.deviceSpec.channels).toBeGreaterThan(0);
    expect(player.deviceSampleFrames).toBeGreaterThan(0);

    player.destroy();
  });

  test.skipIf(!probe)("push queues bytes; clear empties", () => {
    const player = new AudioPlayer();
    const tone = generateTone({ frequency: 440, durationMs: 200 });

    player.push(tone);
    expect(player.queued).toBe(tone.byteLength);

    player.clear();
    expect(player.queued).toBe(0);

    player.destroy();
  });

  test.skipIf(!probe)("gain applies live", () => {
    const player = new AudioPlayer();

    player.gain = 0.25;
    expect(player.gain).toBeCloseTo(0.25, 5);

    player.destroy();
  });

  test.skipIf(!probe)("pause / resume round-trips through SDL", () => {
    const player = new AudioPlayer();

    player.pause();
    expect(player.paused).toBe(true);

    player.resume();
    expect(player.paused).toBe(false);

    player.destroy();
  });

  test.skipIf(!probe)("destroy is idempotent and kills the player", () => {
    const player = new AudioPlayer();
    player.destroy();
    player.destroy(); // no-throw

    expect(() => player.push(new Uint8Array(4))).toThrow(/destroyed/);
  });

  test.skipIf(!probe)("two players coexist (separate devices)", () => {
    const a = new AudioPlayer();
    const b = new AudioPlayer({ sampleRate: 44100 });

    a.push(generateTone({ frequency: 440, durationMs: 50 }));
    b.push(generateTone({ frequency: 660, durationMs: 50 }));

    expect(a.queued).toBeGreaterThan(0);
    expect(b.queued).toBeGreaterThan(0);

    a.destroy();
    b.destroy();
  });

  test.skipIf(!probe)(
    "streamWavInto streams a multi-MB WAV with bounded pushes",
    async () => {
      const player = new AudioPlayer();
      // s16 stereo 48k WAV (≠ the player's f32 format — the conversion
      // stream widens s16→f32): 250_000 frames × 2ch × 2B ≈ 1 MB.
      const bytes = buildWav({
        channels: 2,
        sampleRate: 48000,
        frames: 250_000,
      });
      const dataBytes = 250_000 * 2 * 2;

      // Single-chunk stream: the pump's pacing still runs per chunk.
      const source = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      });

      const stats = await streamWavInto(player, source);

      // bytesPushed counts the CONVERTED bytes (player format f32 stereo
      // = 4 B/sample): s16 bytes × 2.
      expect(stats.bytesPushed).toBe(dataBytes * 2);
      // 250_000 frames / 48_000 Hz ≈ 5.2 s
      expect(stats.durationSeconds).toBeGreaterThan(5);
      expect(stats.durationSeconds).toBeLessThan(6);

      expect(player.queued).toBeGreaterThan(0);

      player.clear();
      player.destroy();
    }
  );

  test.skipIf(!probe)(
    "streamWavInto accepts a ReadableStream source",
    async () => {
      const player = new AudioPlayer();
      // Match the player's format exactly (f32 stereo 48k) → 1:1 bytes.
      const bytes = buildWav({
        encoding: WavEncoding.F32,
        channels: 2,
        sampleRate: 48000,
        frames: 1000,
      });

      // Feed byte-by-byte — the ultimate chunk-boundary straddle — through
      // the real SDL path.
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          for (let i = 0; i < bytes.length; i++)
            controller.enqueue(bytes.subarray(i, i + 1));
          controller.close();
        },
      });

      const stats = await streamWavInto(player, stream);

      expect(stats.bytesPushed).toBe(bytes.byteLength - 44);
      expect(stats.durationSeconds).toBeCloseTo(1000 / 48000, 4);

      player.destroy();
    }
  );
});
