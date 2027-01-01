import { describe, expect, mock, test } from "bun:test";

const mockRaw = { VVID_Width: mock(() => 640) };
const mockWrapped = { VVID_Width: mock(() => 640) };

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
    expect(typeof videoRaw.VVID_Width).toBe("function");
    expect(typeof video.VVID_Width).toBe("function");
    expect(video.VVID_Width({ v: {} as never })).toBe(640);
  });
});
