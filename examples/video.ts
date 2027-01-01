/**
 * Video player demo — opt-in @vulcania/video over Vulcania_video
 * (WebM + AV1/dav1d + Opus/libopus), rendered through the Custom widget.
 *
 *   bun run examples/video.ts              # run until window closes
 *   bun run examples/video.ts --selftest   # exit after 90 frames (CI)
 */
import { App } from "@vulcania/app";
import type { ReconcilableWidget } from "@vulcania/core";
import { FlexAlign, FlexDirection, FlexJustify } from "@vulcania/layout";
import {
  AsyncVideoPlayer,
  terminateVideoWorker,
  Video,
  VideoFit,
  VideoState,
} from "@vulcania/video";
import { Button, Label, Palette, View } from "@vulcania/widgets";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const selftest = process.argv.includes("--selftest");
const here = dirname(fileURLToPath(import.meta.url));
const demoVideoPath = join(here, "assets", "demo.webm");

const app = new App({
  title: "vulcania — video demo (WebM / AV1 / Opus)",
  width: 800,
  height: 540,
  backgroundColor: { r: 17, g: 24, b: 39, a: 255 },
});

const player = new AsyncVideoPlayer({ loop: true, fit: VideoFit.Contain });
let fit: VideoFit = VideoFit.Contain;
let errorText: string | null = null;

try {
  const info = await player.open(demoVideoPath);
  console.log(
    `video: opened ${demoVideoPath} (${info.width}x${info.height}, ` +
      `${info.durationMs ? `${(info.durationMs / 1000).toFixed(2)}s` : "live"}, ` +
      `audio=${info.hasAudio}, backend=${player.backendName})`
  );
  player.play();
} catch (err) {
  errorText = err instanceof Error ? err.message : String(err);
  console.error(`video: ${errorText}`);
}

function formatMs(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function buildTree(): ReconcilableWidget {
  const isPlaying = player.state === VideoState.Playing;
  const durationMs = player.info?.durationMs;
  const timeText =
    durationMs !== null && durationMs !== undefined
      ? `${formatMs(player.currentPtsMs)} / ${formatMs(durationMs)}`
      : formatMs(player.currentPtsMs);

  return View({
    style: {
      width: "100%",
      height: "100%",
      flexDirection: FlexDirection.Column,
      padding: 24,
      gap: 16,
      backgroundColor: "#111827",
    },
    children: [
      View({
        style: {
          flexDirection: FlexDirection.Row,
          alignItems: FlexAlign.Center,
          justifyContent: FlexJustify.SpaceBetween,
        },
        children: [
          Label({
            text: "vulcania video demo",
            style: { color: "#f9fafb" },
          }),
          Label({
            text: `${player.backendName} · ${player.state} · ${timeText}`,
            style: { color: Palette.textMuted },
          }),
        ],
      }),

      errorText
        ? View({
            style: {
              width: "100%",
              height: 360,
              alignItems: FlexAlign.Center,
              justifyContent: FlexJustify.Center,
              backgroundColor: "#1f2937",
              borderRadius: 12,
              padding: 24,
            },
            children: [
              Label({
                text: `Video unavailable: ${errorText}`,
                style: { color: "#f87171" },
              }),
            ],
          })
        : Video({
            player,
            renderer: app.root.renderer.renderer,
            fit,
            style: {
              width: "100%",
              height: 360,
              borderRadius: 12,
              backgroundColor: "#000000",
            },
          }),

      View({
        style: {
          flexDirection: FlexDirection.Row,
          alignItems: FlexAlign.Center,
          gap: 12,
        },
        children: [
          Button({
            onClick: () => {
              if (player.state === VideoState.Playing) {
                player.pause();
              } else {
                player.play();
              }
            },
            children: [Label({ text: isPlaying ? "Pause" : "Play" })],
          }),
          Button({
            onClick: () => {
              player.seek(0);
            },
            children: [Label({ text: "Restart" })],
          }),
          Button({
            onClick: () => {
              fit =
                fit === VideoFit.Contain
                  ? VideoFit.Cover
                  : fit === VideoFit.Cover
                    ? VideoFit.Fill
                    : VideoFit.Contain;
            },
            children: [Label({ text: `Fit: ${fit}` })],
          }),
        ],
      }),
    ],
  });
}

await app.run((a) => {
  a.root.widget = buildTree();
  if (selftest && a.frames >= 90) {
    player.close();
    a.quit();
  }
});

// App.teardown() already called SDL_Quit(), which destroys audio + textures.
player.close({ destroySdl: false });
await terminateVideoWorker();
console.log(`video: ${app.frames} frames, ok`);
