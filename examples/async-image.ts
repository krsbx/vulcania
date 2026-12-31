/**
 * Async Image Loading Demo — uses `@vulcania/image`'s `loadImageTextureAsync`
 * helper to decode an image file on a background worker thread via `IMG_Load`,
 * upload the GPU `SDL_Texture` on the main thread, and immediately destroy the
 * intermediate `SDL_Surface`.
 *
 *   bun run examples/async-image.ts
 *   node examples/async-image.ts
 *   bun run examples/async-image.ts --selftest   # 60-frame lifecycle check
 */
import { App } from "@vulcania/app";
import type { RendererHandle, TextureHandle } from "@vulcania/gpu";
import { destroyTexture } from "@vulcania/gpu";
import { loadImageTextureAsync, terminateImageWorker } from "@vulcania/image";
import type { ReconcilableWidget } from "@vulcania/core";
import { FlexDirection } from "@vulcania/layout";
import { Button, Label, View } from "@vulcania/widgets";
import { fileURLToPath } from "node:url";

const selftest = process.argv.includes("--selftest");
const SAMPLE_IMAGE = fileURLToPath(
  new URL("./assets/icon.png", import.meta.url)
);

const TEXT = "#ffffff";
const MUTED = "#8892b0";
const SURFACE = "#16213e";
const BACKDROP = { r: 15, g: 20, b: 36, a: 255 };

let activeTexture: TextureHandle | null = null;
let loadCount = 0;
let loading = false;
let status = "Idle";

function triggerLoad(renderer: RendererHandle): void {
  if (loading) return;
  loading = true;
  status = "Decoding off-thread...";

  const startedAt = performance.now();
  void loadImageTextureAsync(renderer, SAMPLE_IMAGE)
    .then((texture) => {
      if (activeTexture) {
        destroyTexture(activeTexture);
      }
      activeTexture = texture;
      loadCount++;
      const elapsedMs = (performance.now() - startedAt).toFixed(2);
      status = `Loaded #${loadCount} in ${elapsedMs} ms`;
    })
    .catch((err: unknown) => {
      status = err instanceof Error ? err.message : String(err);
    })
    .finally(() => {
      loading = false;
    });
}

function buildUi(renderer: RendererHandle): ReconcilableWidget {
  return View({
    style: {
      flexDirection: FlexDirection.Column,
      flexGrow: 1,
      padding: 24,
      gap: 16,
    },
    children: [
      Label({
        text: "Async Image Loading Demo",
        style: { fontSize: 22, color: TEXT },
      }),
      Label({
        text: `File: ${SAMPLE_IMAGE}`,
        style: { fontSize: 12, color: MUTED },
      }),
      View({
        style: {
          padding: 16,
          backgroundColor: SURFACE,
          borderRadius: 8,
          gap: 8,
        },
        children: [
          Label({
            text: `Status: ${status}`,
            style: { fontSize: 14, color: TEXT },
          }),
          Label({
            text: `Texture handle: ${activeTexture ? "ready" : "none"}  |  Completed loads: ${loadCount}`,
            style: { fontSize: 12, color: MUTED },
          }),
        ],
      }),
      View({
        style: { flexDirection: FlexDirection.Row, gap: 12 },
        children: [
          Button({
            children: [
              Label({
                text: loading ? "Decoding..." : "Reload Image",
                style: { textAlign: "center", width: "100%" },
              }),
            ],
            onClick: () => triggerLoad(renderer),
            style: { width: 160 },
          }),
        ],
      }),
    ],
  });
}

const app = new App({
  title: "vulcania — async image demo",
  width: 720,
  height: 320,
  backgroundColor: BACKDROP,
});

try {
  triggerLoad(app.root.renderer.renderer);

  await app.run((a) => {
    a.root.widget = buildUi(a.root.renderer.renderer);
    if (selftest && a.frames >= 60) a.quit();
  });
} finally {
  if (activeTexture) {
    destroyTexture(activeTexture);
    activeTexture = null;
  }
  await terminateImageWorker();
}

console.log(
  `async-image: ${app.frames} frames, ${loadCount} loads, status="${status}", ok`
);
