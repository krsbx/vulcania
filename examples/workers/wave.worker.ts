/**
 * Background compute worker for `examples/worker.ts`.
 * Computes animated sine-wave bar heights off the main UI thread and
 * transfers the resulting Float32Array buffer back zero-copy.
 */
import { parentPort } from "node:worker_threads";

export interface WaveRequest {
  frame: number;
  count: number;
}

if (parentPort) {
  const port = parentPort;
  port.on("message", ({ frame, count }: WaveRequest) => {
    const heights = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const phase = frame * 0.08 + i * 0.35;
      heights[i] = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(phase));
    }
    port.postMessage(heights, [heights.buffer]);
  });
}
