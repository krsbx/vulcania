/**
 * Worker Thread Demo — offloads CPU work to a `node:worker_threads` worker
 * while keeping the UI frame loop smooth, and works both unpacked and when
 * packed with `@vulcania/build` (the bundler minifies the worker into
 * `workers/` and injects `VULCANIA_WORKERS_DIR`).
 *
 *   bun run examples/worker.ts
 *   node examples/worker.ts
 *   bun run examples/worker.ts --selftest   # 60-frame lifecycle check
 */
import { App } from "@vulcania/app";
import type { ReconcilableWidget } from "@vulcania/core";
import { FlexAlign, FlexDirection } from "@vulcania/layout";
import {
  Path2D,
  terminateTessellationWorker,
  tessellatePathAsync,
} from "@vulcania/tessellation";
import { Button, Label, View } from "@vulcania/widgets";
import { Worker } from "node:worker_threads";

const selftest = process.argv.includes("--selftest");

const BAR_COUNT = 24;
const ACCENT = "#e94560";
const SURFACE = "#16213e";
const TEXT = "#ffffff";
const MUTED = "#8892b0";
const BACKDROP = { r: 15, g: 20, b: 36, a: 255 };

const computeWorker = new Worker(
  new URL("./workers/wave.worker.ts", import.meta.url)
);

let latestHeights = new Float32Array(BAR_COUNT).fill(0.5);
let workerResponses = 0;
let workerBusy = false;
let paused = false;
let starVertices = 0;

computeWorker.on("message", (heights: Float32Array<ArrayBuffer>) => {
  latestHeights = heights;
  workerResponses++;
  workerBusy = false;
});

// Also exercise @vulcania/tessellation's built-in worker off-thread.
const star = new Path2D();
for (let i = 0; i < 10; i++) {
  const angle = (i * Math.PI) / 5 - Math.PI / 2;
  const r = i % 2 === 0 ? 60 : 25;
  const pt = { x: 80 + Math.cos(angle) * r, y: 80 + Math.sin(angle) * r };
  if (i === 0) star.moveTo(pt);
  else star.lineTo(pt);
}
star.closePath();
void tessellatePathAsync([...star.commands]).then((res) => {
  starVertices = res.vertexCount;
});

function buildUi(): ReconcilableWidget {
  return View({
    style: {
      flexDirection: FlexDirection.Column,
      flexGrow: 1,
      padding: 24,
      gap: 16,
    },
    children: [
      Label({
        text: "Worker Thread Demo",
        style: { fontSize: 22, color: TEXT },
      }),
      Label({
        text: `Worker frames: ${workerResponses}  |  Tessellated star vertices: ${starVertices}`,
        style: { fontSize: 13, color: MUTED },
      }),
      View({
        style: {
          flexDirection: FlexDirection.Row,
          alignItems: FlexAlign.End,
          gap: 6,
          height: 220,
          padding: 16,
          backgroundColor: SURFACE,
          borderRadius: 8,
        },
        children: Array.from(latestHeights, (ratio, idx) =>
          View({
            key: `bar-${idx}`,
            style: {
              flexGrow: 1,
              height: Math.round(ratio * 180),
              backgroundColor: ACCENT,
              borderRadius: 4,
            },
          })
        ),
      }),
      View({
        style: { flexDirection: FlexDirection.Row, gap: 12 },
        children: [
          Button({
            children: [
              Label({
                text: paused ? "Resume Worker" : "Pause Worker",
                style: {
                  textAlign: "center",
                  width: "100%",
                },
              }),
            ],
            onClick: () => {
              paused = !paused;
            },
            style: {
              width: 150,
            },
          }),
        ],
      }),
    ],
  });
}

const app = new App({
  title: "vulcania — worker demo",
  width: 720,
  height: 420,
  backgroundColor: BACKDROP,
});

try {
  await app.run((a) => {
    if (!paused && !workerBusy) {
      workerBusy = true;
      computeWorker.postMessage({ frame: a.frames, count: BAR_COUNT });
    }
    a.root.widget = buildUi();
    if (selftest && a.frames >= 60) a.quit();
  });
} finally {
  await computeWorker.terminate();
  await terminateTessellationWorker();
}

console.log(
  `worker: ${app.frames} frames, ${workerResponses} worker updates, ${starVertices} star vertices, ok`
);
