import * as realBindings from "@vulcania/bindings";
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test";
import type { RendererHandle, TextureHandle } from "./types.ts";

const FAKE_RENDERER = { __brand: "Renderer" } as unknown as RendererHandle;
const FAKE_TEXTURE = { __brand: "Texture" } as unknown as TextureHandle;

interface TextureSdlMocks {
  createTex: ReturnType<typeof mock<() => TextureHandle | null>>;
  updateTex: ReturnType<typeof mock<() => boolean>>;
  destroyTex: ReturnType<typeof mock<() => void>>;
  getError: ReturnType<typeof mock<() => string>>;
}

function createTextureSdlMocks(): TextureSdlMocks {
  return {
    createTex: mock((): TextureHandle | null => FAKE_TEXTURE),
    updateTex: mock(() => true),
    destroyTex: mock(() => {}),
    getError: mock(() => "mock texture error"),
  };
}

let mocks: TextureSdlMocks = createTextureSdlMocks();

mock.module("@vulcania/bindings", () => ({
  ...realBindings,
  sdl: {
    SDL_CreateProperties: () => 1,
    SDL_SetNumberProperty: () => true,
    SDL_DestroyProperties: () => {},
    SDL_CreateTextureWithProperties: () => mocks.createTex(),
    SDL_UpdateTexture: () => mocks.updateTex(),
    SDL_SetTextureBlendMode: () => true,
    SDL_DestroyTexture: () => mocks.destroyTex(),
    SDL_GetError: () => mocks.getError(),
  },
}));

const { createTextureFromPixels, destroyTexture } = (await import(
  `${import.meta.dir}/textures.ts?mocked=${Date.now()}`
)) as typeof import("./textures.ts");

afterAll(() => {
  mock.module("@vulcania/bindings", () => ({ ...realBindings }));
});

describe("textures", () => {
  beforeEach(() => {
    mocks = createTextureSdlMocks();
  });

  test("createTextureFromPixels succeeds and destroyTexture delegates to SDL", () => {
    const tex = createTextureFromPixels({
      renderer: FAKE_RENDERER,
      width: 2,
      height: 2,
      pixels: new Uint8Array(16),
      format: 0,
    });
    expect(tex).toBe(FAKE_TEXTURE);

    destroyTexture(tex);
    expect(mocks.destroyTex).toHaveBeenCalledTimes(1);
  });

  test("throws when SDL_CreateTextureWithProperties returns null", () => {
    mocks.createTex.mockImplementationOnce(() => null);

    expect(() =>
      createTextureFromPixels({
        renderer: FAKE_RENDERER,
        width: 2,
        height: 2,
        pixels: new Uint8Array(16),
        format: 0,
      })
    ).toThrow("createTextureFromPixels: mock texture error");
  });

  test("throws when SDL_UpdateTexture returns false", () => {
    mocks.updateTex.mockImplementationOnce(() => false);

    expect(() =>
      createTextureFromPixels({
        renderer: FAKE_RENDERER,
        width: 2,
        height: 2,
        pixels: new Uint8Array(16),
        format: 0,
      })
    ).toThrow("SDL_UpdateTexture: mock texture error");
  });
});
