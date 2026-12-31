import { describe, expect, test } from "bun:test";
import { PathCommandType } from "./enums.ts";

describe("PathCommandType", () => {
  test("exposes expected discriminants", () => {
    expect(PathCommandType.Move).toBe("move");
    expect(PathCommandType.Line).toBe("line");
    expect(PathCommandType.Quadratic).toBe("quadratic");
    expect(PathCommandType.Cubic).toBe("cubic");
    expect(PathCommandType.Arc).toBe("arc");
    expect(PathCommandType.Close).toBe("close");
  });
});
