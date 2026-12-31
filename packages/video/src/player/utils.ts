import {
  PixelFormat,
  sdl,
  SdlDefines,
  TextureAccess,
} from "@vulcania/bindings";
import type { TextureHandle } from "@vulcania/gpu";
import { VideoPixelFormat } from "../enums.ts";

const PROP_TEXTURE_CREATE_FORMAT = "SDL.texture.create.format";
const PROP_TEXTURE_CREATE_ACCESS = "SDL.texture.create.access";
const PROP_TEXTURE_CREATE_WIDTH = "SDL.texture.create.width";
const PROP_TEXTURE_CREATE_HEIGHT = "SDL.texture.create.height";

export function createStreamingTexture(
  renderer: unknown,
  width: number,
  height: number,
  pixelFormat: VideoPixelFormat
): TextureHandle {
  const props = sdl.SDL_CreateProperties();
  sdl.SDL_SetNumberProperty({
    props,
    name: PROP_TEXTURE_CREATE_FORMAT,
    value:
      pixelFormat === VideoPixelFormat.I420
        ? PixelFormat.SDL_PIXELFORMAT_IYUV
        : PixelFormat.SDL_PIXELFORMAT_RGBA32,
  });
  sdl.SDL_SetNumberProperty({
    props,
    name: PROP_TEXTURE_CREATE_ACCESS,
    value: TextureAccess.SDL_TEXTUREACCESS_STREAMING,
  });
  sdl.SDL_SetNumberProperty({
    props,
    name: PROP_TEXTURE_CREATE_WIDTH,
    value: width,
  });
  sdl.SDL_SetNumberProperty({
    props,
    name: PROP_TEXTURE_CREATE_HEIGHT,
    value: height,
  });

  const texture = sdl.SDL_CreateTextureWithProperties({
    renderer: renderer as Parameters<
      typeof sdl.SDL_CreateTextureWithProperties
    >[0]["renderer"],
    props,
  });
  sdl.SDL_DestroyProperties({ props });

  if (!texture) {
    throw new Error(`createStreamingTexture: ${sdl.SDL_GetError()}`);
  }

  sdl.SDL_SetTextureBlendMode({
    texture,
    blendMode: SdlDefines.SDL_BLENDMODE_BLEND,
  });

  return texture;
}

export interface UpdateVideoTextureOptions {
  texture: TextureHandle;
  frameBuffer: Uint8Array;
  width: number;
  height: number;
  pixelFormat: VideoPixelFormat;
}

export function updateVideoTexture(options: UpdateVideoTextureOptions): void {
  const { texture, frameBuffer, width, height, pixelFormat } = options;

  if (pixelFormat === VideoPixelFormat.I420) {
    const uvW = (width + 1) >> 1;
    const uvH = (height + 1) >> 1;
    const ySize = width * height;
    const uvSize = uvW * uvH;

    const yPlane = frameBuffer.subarray(0, ySize);
    const uPlane = frameBuffer.subarray(ySize, ySize + uvSize);
    const vPlane = frameBuffer.subarray(ySize + uvSize, ySize + uvSize * 2);

    if (
      !sdl.SDL_UpdateYUVTexture({
        texture,
        rect: null,
        Yplane: yPlane,
        Ypitch: width,
        Uplane: uPlane,
        Upitch: uvW,
        Vplane: vPlane,
        Vpitch: uvW,
      })
    ) {
      throw new Error(`SDL_UpdateYUVTexture: ${sdl.SDL_GetError()}`);
    }
    return;
  }

  if (
    !sdl.SDL_UpdateTexture({
      texture,
      rect: null,
      pixels: frameBuffer,
      pitch: width * 4,
    })
  ) {
    throw new Error(`SDL_UpdateTexture: ${sdl.SDL_GetError()}`);
  }
}