import { describe, expect, mock, test } from "bun:test";

const mockRaw = { vvid_width: mock(() => 640) };
const mockWrapped = { vvid_width: mock(() => 640) };

mock.module("./bun.ts", () => ({
  videoRaw: mockRaw,
  video: mockWrapped,
}));

mock.module("./node.ts", () => ({
  videoRaw: mockRaw,
  video: mockWrapped,
}));

const { video, videoRaw } = await import("./index.ts");

describe("bindings/index", () => {
  test("lazily resolves videoRaw and video exports", () => {
    expect(typeof videoRaw.vvid_width).toBe("function");
    expect(typeof video.vvid_width).toBe("function");
    expect(video.vvid_width({ v: {} as never })).toBe(640);
  });
});
