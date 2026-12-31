import { describe, expect, test } from "bun:test";
import { ImageProbeFormat, ImageSaveFormat, ImageWorkerOp } from "./enums.ts";

describe("image worker enums", () => {
  test("ImageWorkerOp exposes expected operation names", () => {
    expect(ImageWorkerOp).toEqual({
      LoadFile: "load-file",
      LoadMemory: "load-memory",
      LoadSizedSvg: "load-sized-svg",
      SaveFile: "save-file",
      LoadAnimation: "load-animation",
      ProbeFormat: "probe-format",
    });
  });

  test("ImageSaveFormat and ImageProbeFormat contain expected format tags", () => {
    expect(ImageSaveFormat.Png).toBe("png");
    expect(ImageSaveFormat.Jpg).toBe("jpg");
    expect(ImageSaveFormat.Avif).toBe("avif");
    expect(ImageProbeFormat.Png).toBe("png");
    expect(ImageProbeFormat.Svg).toBe("svg");
    expect(ImageProbeFormat.Webp).toBe("webp");
    expect(ImageProbeFormat.Qoi).toBe("qoi");
  });
});
