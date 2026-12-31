import { beforeEach, describe, expect, mock, test } from "bun:test";
import type { TextureHandle } from "@vulcania/gpu";
import { VideoPixelFormat } from "../enums.ts";

const actualBindings = await import("@vulcania/bindings");
const FAKE_PROPS = 42;
const FAKE_TEXTURE = {} as TextureHandle;

const mockSdl = {
  ...actualBindings.sdl,
  SDL_CreateProperties: mock(() => FAKE_PROPS),
  SDL_SetNumberProperty: mock(() => true),
  SDL_CreateTextureWithProperties: mock(
    () => FAKE_TEXTURE as TextureHandle | null
  ),
  SDL_DestroyProperties: mock(() => {}),
  SDL_SetTextureBlendMode: mock(() => true),
  SDL_UpdateYUVTexture: mock(() => true),
  SDL_UpdateTexture: mock(() => true),
  SDL_GetError: mock(() => "sdl boom"),
};

mock.module("@vulcania/bindings", () => ({
  ...actualBindings,
  sdl: mockSdl,
}));

const { createStreamingTexture, updateVideoTexture } =
  await import("./utils.ts");

function resetMocks(): void {
  mockSdl.SDL_CreateProperties.mockClear();
  mockSdl.SDL_SetNumberProperty.mockClear();
  mockSdl.SDL_CreateTextureWithProperties.mockClear();
  mockSdl.SDL_DestroyProperties.mockClear();
  mockSdl.SDL_SetTextureBlendMode.mockClear();
  mockSdl.SDL_UpdateYUVTexture.mockClear();
  mockSdl.SDL_UpdateTexture.mockClear();
  mockSdl.SDL_GetError.mockClear();

  mockSdl.SDL_CreateTextureWithProperties.mockImplementation(
    () => FAKE_TEXTURE
  );
  mockSdl.SDL_UpdateYUVTexture.mockImplementation(() => true);
  mockSdl.SDL_UpdateTexture.mockImplementation(() => true);
}

describe("player/utils", () => {
  beforeEach(resetMocks);

  test("createStreamingTexture sets IYUV format for I420 and blend mode", () => {
    const tex = createStreamingTexture({}, 640, 360, VideoPixelFormat.I420);

    expect(tex).toBe(FAKE_TEXTURE);
    expect(mockSdl.SDL_SetNumberProperty).toHaveBeenCalledWith({
      props: FAKE_PROPS,
      name: "SDL.texture.create.format",
      value: actualBindings.PixelFormat.SDL_PIXELFORMAT_IYUV,
    });
    expect(mockSdl.SDL_DestroyProperties).toHaveBeenCalledWith({
      props: FAKE_PROPS,
    });
    expect(mockSdl.SDL_SetTextureBlendMode).toHaveBeenCalledWith({
      texture: FAKE_TEXTURE,
      blendMode: actualBindings.SdlDefines.SDL_BLENDMODE_BLEND,
    });
  });

  test("createStreamingTexture sets RGBA32 format and throws on null texture", () => {
    createStreamingTexture({}, 320, 180, VideoPixelFormat.Rgba32);
    expect(mockSdl.SDL_SetNumberProperty).toHaveBeenCalledWith({
      props: FAKE_PROPS,
      name: "SDL.texture.create.format",
      value: actualBindings.PixelFormat.SDL_PIXELFORMAT_RGBA32,
    });

    mockSdl.SDL_CreateTextureWithProperties.mockImplementation(() => null);
    expect(() =>
      createStreamingTexture({}, 320, 180, VideoPixelFormat.Rgba32)
    ).toThrow("createStreamingTexture: sdl boom");
  });

  test("updateVideoTexture uploads I420 planes and throws on SDL error", () => {
    const buf = new Uint8Array(24);
    updateVideoTexture({
      texture: FAKE_TEXTURE,
      frameBuffer: buf,
      width: 4,
      height: 4,
      pixelFormat: VideoPixelFormat.I420,
    });

    expect(mockSdl.SDL_UpdateYUVTexture).toHaveBeenCalledWith({
      texture: FAKE_TEXTURE,
      rect: null,
      Yplane: buf.subarray(0, 16),
      Ypitch: 4,
      Uplane: buf.subarray(16, 20),
      Upitch: 2,
      Vplane: buf.subarray(20, 24),
      Vpitch: 2,
    });

    mockSdl.SDL_UpdateYUVTexture.mockImplementation(() => false);
    expect(() =>
      updateVideoTexture({
        texture: FAKE_TEXTURE,
        frameBuffer: buf,
        width: 4,
        height: 4,
        pixelFormat: VideoPixelFormat.I420,
      })
    ).toThrow("SDL_UpdateYUVTexture: sdl boom");
  });

  test("updateVideoTexture uploads RGBA32 buffer and throws on SDL error", () => {
    const buf = new Uint8Array(64);
    updateVideoTexture({
      texture: FAKE_TEXTURE,
      frameBuffer: buf,
      width: 4,
      height: 4,
      pixelFormat: VideoPixelFormat.Rgba32,
    });

    expect(mockSdl.SDL_UpdateTexture).toHaveBeenCalledWith({
      texture: FAKE_TEXTURE,
      rect: null,
      pixels: buf,
      pitch: 16,
    });

    mockSdl.SDL_UpdateTexture.mockImplementation(() => false);
    expect(() =>
      updateVideoTexture({
        texture: FAKE_TEXTURE,
        frameBuffer: buf,
        width: 4,
        height: 4,
        pixelFormat: VideoPixelFormat.Rgba32,
      })
    ).toThrow("SDL_UpdateTexture: sdl boom");
  });
});