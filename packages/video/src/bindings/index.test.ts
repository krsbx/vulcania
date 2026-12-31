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
    expect(videoRaw.vvid_width as unknown).toBe(mockRaw.vvid_width);
    expect(video.vvid_width as unknown).toBe(mockWrapped.vvid_width);
  });
});
