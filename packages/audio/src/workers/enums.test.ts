import { describe, expect, test } from "bun:test";
import { AudioWorkerOp } from "./enums.ts";

describe("AudioWorkerOp", () => {
  test("exposes expected operation names", () => {
    expect(AudioWorkerOp).toEqual({
      ParseWav: "parse-wav",
      GenerateTone: "generate-tone",
      LoadMixAudio: "load-mix-audio",
    });
  });
});
