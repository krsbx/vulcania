/**
 * HiDPI contract — window pixel density > 1 must rasterize geometry at
 * DEVICE pixels (sharp edges) while drawing coordinates stay logical.
 *
 * Probe-verified against SDL 3.4.18 on a 2× display:
 * - SDL_SetRenderScale multiplies drawing coordinates; geometry lands at
 *   exactly 2× logical, so triangle rasterization is device-pixel sharp.
 * - SDL's clip rect does NOT follow the render scale — it stays in output
 *   pixels, so the renderer must scale clip rects itself (applyClip).
 *
 * Skipped when there is no display (headless CI), like renderer.test.
 */
import { sdl, SdlDefines } from "@vulcania/bindings";
import { afterAll, describe, expect, test } from "bun:test";
import { GpuRenderer, rgba } from "../src/index.ts";

const WINDOW_HIGH_PIXEL_DENSITY = 0x2000; // SDL_video.h:210

const initOk = sdl.SDL_Init({ flags: SdlDefines.SDL_INIT_VIDEO });
const window = initOk
  ? sdl.SDL_CreateWindow({
      title: "vulcania hidpi probe",
      w: 128,
      h: 128,
      flags: SdlDefines.SDL_WINDOW_HIDDEN | WINDOW_HIGH_PIXEL_DENSITY,
    })
  : null;
const density = window ? sdl.SDL_GetWindowPixelDensity({ window }) : 0;

afterAll(() => {
  if (window) {
    sdl.SDL_DestroyWindow({ window });
    sdl.SDL_Quit();
  }
});

describe("HiDPI rendering", () => {
  test.skipIf(!window || density === 1)(
    "density is 2 on this display (probe precondition)",
    () => {
      expect(density).toBe(2);
    }
  );

  test.skipIf(!window || density === 1)(
    "scaled drawing lands at device pixels; clip stays in output pixels",
    () => {
      const gpu = new GpuRenderer(window!, { driver: "software" });
      gpu.clearColor = { r: 0, g: 0, b: 0, a: 255 };

      // Clip logical (0,0,40,40). With the renderer's density scaling the
      // clip becomes device (0,0,80,80); the fill logical (30,5,20,10)
      // lands at device (60..100, 10..30) — visible inside 60..80,
      // clipped from 80 on.
      gpu.pushClip({ x: 0, y: 0, w: 40, h: 40 });
      gpu.beginFrame();
      gpu.fillRect({
        x: 30,
        y: 5,
        w: 20,
        h: 10,
        color: rgba({ r: 255, g: 0, b: 0 }),
      });
      gpu.flush();

      const rect = new Int32Array([0, 0, 256, 256]);
      const surface = sdl.SDL_RenderReadPixels({
        renderer: gpu.renderer,
        rect,
      });
      if (!surface)
        throw new Error(`SDL_RenderReadPixels: ${sdl.SDL_GetError()}`);
      const rp = (x: number, y: number): number => {
        const r = new Float32Array(1);
        const g = new Float32Array(1);
        const b = new Float32Array(1);
        const a = new Float32Array(1);
        if (!sdl.SDL_ReadSurfacePixelFloat({ surface, x, y, r, g, b, a })) {
          throw new Error(`SDL_ReadSurfacePixelFloat(${x},${y})`);
        }
        return r[0]!;
      };

      // Device (70,20): inside the fill AND inside the scaled clip.
      expect(rp(70, 20)).toBeGreaterThan(0.9);
      // Device (90,20): inside the fill but beyond the scaled clip.
      expect(rp(90, 20)).toBeLessThan(0.1);
      // Device (50,20): left of the fill entirely.
      expect(rp(50, 20)).toBeLessThan(0.1);

      sdl.SDL_DestroySurface({ surface });
      gpu.destroy();
    }
  );
});
