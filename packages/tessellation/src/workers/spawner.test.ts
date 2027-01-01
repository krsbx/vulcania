import { describe, expect, spyOn, test } from "bun:test";
import { PathCommandType } from "../enums.ts";
import { terminateTessellationWorker } from "./async.ts";
import { WORKER_STATE } from "./constants.ts";
import { runInWorker } from "./spawner.ts";
import { TessellationWorkerOp } from "./enums.ts";

describe("runInWorker error paths", () => {
  test("rejects when worker responds with ok=false", async () => {
    await terminateTessellationWorker();
    const promise = runInWorker((id) => ({
      id,
      type: TessellationWorkerOp.ParseSvgDocument,
      svg: `<svg viewBox="0 0 10" />`,
    }));

    await expect(promise).rejects.toThrow(/Invalid SVG viewBox/);
  });

  test("rejects pending jobs when worker emits error event", async () => {
    await terminateTessellationWorker();
    // Kick off worker creation with a valid job first, then emit error.
    const first = runInWorker((id) => ({
      id,
      type: TessellationWorkerOp.ParseSvgDocument,
      svg: `<svg />`,
    }));
    await first;

    const pending = new Promise<never>((resolve, reject) => {
      WORKER_STATE.pending.set(12345, {
        resolve: resolve as (value: never) => void,
        reject,
      });
    });

    WORKER_STATE.worker!.emit("error", new Error("boom"));
    await expect(pending).rejects.toThrow(/boom/);
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("rejects pending jobs when worker exits unexpectedly", async () => {
    await terminateTessellationWorker();
    const first = runInWorker((id) => ({
      id,
      type: TessellationWorkerOp.ParseSvgDocument,
      svg: `<svg />`,
    }));
    await first;

    const worker = WORKER_STATE.worker!;
    const pending = new Promise<never>((resolve, reject) => {
      WORKER_STATE.pending.set(54321, {
        resolve: resolve as (value: never) => void,
        reject,
      });
    });

    worker.emit("exit", 1);
    await expect(pending).rejects.toThrow(/exited with code 1/);
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
    await worker.terminate();
  });

  test("resolves TessellatePath response with positions and vertexCount", async () => {
    await terminateTessellationWorker();
    try {
      const result = await runInWorker<{
        positions: Float32Array;
        vertexCount: number;
      }>((id) => ({
        id,
        type: TessellationWorkerOp.TessellatePath,
        commands: [
          { type: PathCommandType.Move, to: { x: 0, y: 0 } },
          { type: PathCommandType.Line, to: { x: 10, y: 0 } },
          { type: PathCommandType.Line, to: { x: 10, y: 10 } },
          { type: PathCommandType.Close },
        ],
      }));
      expect(result.vertexCount).toBe(3);
      expect(result.positions).toHaveLength(6);
    } finally {
      await terminateTessellationWorker();
    }
  });

  test("selects ./workers.js branch when import.meta.url does not end with .ts", async () => {
    await terminateTessellationWorker();
    const endsWithSpy = spyOn(String.prototype, "endsWith").mockImplementation(
      function (this: string, suffix: string): boolean {
        if (suffix === ".ts" && this.includes("spawner.ts")) return false;
        return String.prototype.slice.call(this, -suffix.length) === suffix;
      }
    );
    try {
      const mod = (await import(
        `${import.meta.dir}/spawner.ts?jsbranch=${Date.now()}`
      )) as typeof import("./spawner.ts");
      const promise = mod.runInWorker((id) => ({
        id,
        type: TessellationWorkerOp.ParseSvgDocument,
        svg: `<svg />`,
      }));
      await expect(promise).resolves.toBeDefined();
    } finally {
      endsWithSpy.mockRestore();
      await terminateTessellationWorker();
    }
  });
});
