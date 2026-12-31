import { describe, expect, test } from "bun:test";
import { earclip } from "./index.ts";

describe("earclip", () => {
  test("ignores degenerate holes (< 3 vertices)", () => {
    const positions = earclip({
      outer: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      holes: [
        [
          { x: 2, y: 2 },
          { x: 4, y: 4 },
        ],
      ],
    });

    expect(positions).toHaveLength(12);
  });
});
