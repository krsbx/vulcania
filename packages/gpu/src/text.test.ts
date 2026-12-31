import * as realBindings from "@vulcania/bindings";
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test";
import type {
  RendererHandle,
  TextureDrawOptions,
  TextureHandle,
} from "./types.ts";

const FAKE_RENDERER = { __brand: "Renderer" } as unknown as RendererHandle;
const FAKE_FONT = {
  __brand: "TtfFont",
} as unknown as NonNullable<ReturnType<typeof realBindings.ttf.TTF_OpenFont>>;
const FAKE_SURFACE = {
  __brand: "Surface",
} as unknown as NonNullable<
  ReturnType<typeof realBindings.ttf.TTF_RenderText_Blended>
>;
const FAKE_TEXTURE = { __brand: "Texture" } as unknown as TextureHandle;

interface TtfSdlMocks {
  ttfInit: ReturnType<typeof mock<() => boolean>>;
  ttfOpenFont: ReturnType<
    typeof mock<
      (args: { file: string; ptsize: number }) => typeof FAKE_FONT | null
    >
  >;
  ttfGetSize: ReturnType<
    typeof mock<(args: { w: Int32Array; h: Int32Array }) => boolean>
  >;
  ttfRender: ReturnType<typeof mock<() => typeof FAKE_SURFACE | null>>;
  ttfClose: ReturnType<typeof mock<() => void>>;
  createTexture: ReturnType<typeof mock<() => TextureHandle | null>>;
  destroySurface: ReturnType<typeof mock<() => void>>;
  destroyTexture: ReturnType<typeof mock<() => void>>;
  getError: ReturnType<typeof mock<() => string>>;
}

function createTtfSdlMocks(): TtfSdlMocks {
  return {
    ttfInit: mock(() => true),
    ttfOpenFont: mock(
      (_args: { file: string; ptsize: number }): typeof FAKE_FONT | null =>
        FAKE_FONT
    ),
    ttfGetSize: mock((args: { w: Int32Array; h: Int32Array }): boolean => {
      args.w[0] = 120;
      args.h[0] = 32;
      return true;
    }),
    ttfRender: mock((): typeof FAKE_SURFACE | null => FAKE_SURFACE),
    ttfClose: mock(() => {}),
    createTexture: mock((): TextureHandle | null => FAKE_TEXTURE),
    destroySurface: mock(() => {}),
    destroyTexture: mock(() => {}),
    getError: mock(() => "mock ttf error"),
  };
}

let mocks: TtfSdlMocks = createTtfSdlMocks();

mock.module("@vulcania/bindings", () => ({
  ...realBindings,
  ttf: {
    TTF_Init: () => mocks.ttfInit(),
    TTF_OpenFont: (args: { file: string; ptsize: number }) =>
      mocks.ttfOpenFont(args),
    TTF_GetStringSize: (args: { w: Int32Array; h: Int32Array }) =>
      mocks.ttfGetSize(args),
    TTF_RenderText_Blended: () => mocks.ttfRender(),
    TTF_CloseFont: () => mocks.ttfClose(),
  },
  sdl: {
    SDL_CreateTextureFromSurface: () => mocks.createTexture(),
    SDL_DestroySurface: () => mocks.destroySurface(),
    SDL_DestroyTexture: () => mocks.destroyTexture(),
    SDL_GetError: () => mocks.getError(),
  },
}));

const { TtfFont } = (await import(
  `${import.meta.dir}/text.ts?mocked=${Date.now()}`
)) as typeof import("./text.ts");

afterAll(() => {
  mock.module("@vulcania/bindings", () => ({ ...realBindings }));
});

describe("TtfFont", () => {
  beforeEach(() => {
    mocks = createTtfSdlMocks();
  });

  test("initializes, measures scaled by density, caches draw runs, and destroys", () => {
    const font = new TtfFont(FAKE_RENDERER, "/fonts/inter.ttf", 16, 2);

    expect(font.density).toBe(2);
    expect(font.font).toBe(FAKE_FONT);
    expect(mocks.ttfOpenFont).toHaveBeenCalledWith({
      file: "/fonts/inter.ttf",
      ptsize: 32,
    });

    expect(font.measure("Hello")).toEqual({ width: 60, height: 16 });
    expect(font.cacheSize).toBe(0);

    const drawn: TextureDrawOptions[] = [];
    const gpu = {
      drawTexture(opts: TextureDrawOptions): void {
        drawn.push(opts);
      },
    };

    font.draw(gpu, { x: 10, y: 20, text: "Hello" });
    font.draw(gpu, { x: 15, y: 25, text: "Hello", tint: 0xff0000ff });

    expect(font.cacheSize).toBe(1);
    expect(mocks.ttfRender).toHaveBeenCalledTimes(1);
    expect(mocks.destroySurface).toHaveBeenCalledTimes(1);
    expect(drawn[0]).toEqual({
      texture: FAKE_TEXTURE,
      x: 10,
      y: 20,
      w: 60,
      h: 16,
      tint: 0xffffffff,
    });
    expect(drawn[1]!.tint).toBe(0xff0000ff);

    font.destroy();
    expect(font.cacheSize).toBe(0);
    expect(mocks.destroyTexture).toHaveBeenCalledTimes(1);
    expect(mocks.ttfClose).toHaveBeenCalledTimes(1);
  });

  test("throws on constructor, measure, and render errors", () => {
    mocks.ttfInit.mockImplementationOnce(() => false);
    expect(() => new TtfFont(FAKE_RENDERER, "/f.ttf", 12)).toThrow(
      "TTF_Init: mock ttf error"
    );

    mocks.ttfOpenFont.mockImplementationOnce(() => null);
    expect(() => new TtfFont(FAKE_RENDERER, "/f.ttf", 12)).toThrow(
      "TTF_OpenFont(/f.ttf): mock ttf error"
    );

    const font = new TtfFont(FAKE_RENDERER, "/f.ttf", 12);

    mocks.ttfGetSize.mockImplementationOnce(() => false);
    expect(() => font.measure("x")).toThrow(
      "TTF_GetStringSize: mock ttf error"
    );

    const gpu = {
      drawTexture(_opts: TextureDrawOptions): void {},
    };

    mocks.ttfRender.mockImplementationOnce(() => null);
    expect(() => font.draw(gpu, { x: 0, y: 0, text: "fail1" })).toThrow(
      "TTF_RenderText_Blended: mock ttf error"
    );

    mocks.createTexture.mockImplementationOnce(() => null);
    expect(() => font.draw(gpu, { x: 0, y: 0, text: "fail2" })).toThrow(
      "SDL_CreateTextureFromSurface: mock ttf error"
    );
    expect(mocks.destroySurface).toHaveBeenCalledTimes(1);

    font.destroy();
  });
});
