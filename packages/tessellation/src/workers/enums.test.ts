import { describe, expect, test } from "bun:test";
import { TessellationWorkerOp } from "./enums.ts";

describe("TessellationWorkerOp", () => {
  test("exposes worker operation discriminants", () => {
    expect(TessellationWorkerOp.TessellatePath).toBe("tessellatePath");
    expect(TessellationWorkerOp.ParseSvgDocument).toBe("parseSvgDocument");
  });
});
