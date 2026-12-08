import { afterAll, describe, expect, test } from "bun:test";
import {
  Path2D,
  parseSvgDocumentAsync,
  terminateTessellationWorker,
  tessellatePath,
  tessellatePathAsync,
} from "../src/index.ts";

describe("tessellation worker", () => {
  afterAll(async () => {
    await terminateTessellationWorker();
  });

  test("tessellatePathAsync matches sync tessellatePath", async () => {
    const path = new Path2D();
    path.moveTo({ x: 0, y: 0 });
    path.lineTo({ x: 100, y: 0 });
    path.lineTo({ x: 100, y: 50 });
    path.lineTo({ x: 0, y: 50 });
    path.closePath();

    const sync = tessellatePath(path);
    const asyncResult = await tessellatePathAsync([...path.commands]);

    expect(asyncResult.vertexCount).toBe(sync.vertexCount);
    expect(asyncResult.positions).toBeInstanceOf(Float32Array);
    expect(Array.from(asyncResult.positions)).toEqual(sync.positions);
  });

  test("parseSvgDocumentAsync parses SVG off-thread", async () => {
    const svg = `<svg viewBox="0 0 24 24"><path d="M 0 0 L 10 0 L 10 10 Z" fill="#ff0000" /></svg>`;
    const scene = await parseSvgDocumentAsync(svg);

    expect(scene.viewBox).toEqual({ x: 0, y: 0, width: 24, height: 24 });
    expect(scene.items.length).toBe(1);
  });
});
