import * as realBindings from "@vulcania/bindings";
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test";
import type { RendererHandle, TextureHandle, WindowHandle } from "./types.ts";

const FAKE_WINDOW = { __brand: "Window" } as unknown as WindowHandle;
const FAKE_RENDERER = { __brand: "Renderer" } as unknown as RendererHandle;
const FAKE_TEXTURE = { __brand: "Texture" } as unknown as TextureHandle;

interface GpuSdlMocks {
  createWithProps: ReturnType<typeof mock<() => RendererHandle | null>>;
  createRenderer: ReturnType<typeof mock<() => RendererHandle | null>>;
  clearError: ReturnType<typeof mock<() => boolean>>;
  getError: ReturnType<typeof mock<() => string>>;
  getPixelDensity: ReturnType<typeof mock<() => number>>;
  setRenderScale: ReturnType<typeof mock<() => boolean>>;
  renderClear: ReturnType<typeof mock<() => boolean>>;
  setClipRect: ReturnType<typeof mock<() => boolean>>;
  renderGeometry: ReturnType<typeof mock<() => boolean>>;
  renderPresent: ReturnType<typeof mock<() => boolean>>;
  destroyRenderer: ReturnType<typeof mock<() => void>>;
}

function createGpuSdlMocks(): GpuSdlMocks {
  return {
    createWithProps: mock((): RendererHandle | null => FAKE_RENDERER),
    createRenderer: mock((): RendererHandle | null => FAKE_RENDERER),
    clearError: mock(() => true),
    getError: mock(() => "mock gpu error"),
    getPixelDensity: mock(() => 1),
    setRenderScale: mock(() => true),
    renderClear: mock(() => true),
    setClipRect: mock(() => true),
    renderGeometry: mock(() => true),
    renderPresent: mock(() => true),
    destroyRenderer: mock(() => {}),
  };
}

let mocks: GpuSdlMocks = createGpuSdlMocks();

mock.module("@vulcania/bindings", () => ({
  ...realBindings,
  sdl: {
    SDL_CreateProperties: () => 1,
    SDL_SetStringProperty: () => true,
    SDL_SetPointerProperty: () => true,
    SDL_DestroyProperties: () => {},
    SDL_CreateRendererWithProperties: () => mocks.createWithProps(),
    SDL_CreateRenderer: () => mocks.createRenderer(),
    SDL_ClearError: () => mocks.clearError(),
    SDL_GetError: () => mocks.getError(),
    SDL_GetRendererName: () => "mock",
    SDL_SetRenderDrawBlendMode: () => true,
    SDL_GetWindowPixelDensity: () => mocks.getPixelDensity(),
    SDL_SetRenderScale: () => mocks.setRenderScale(),
    SDL_SetRenderDrawColor: () => true,
    SDL_RenderClear: () => mocks.renderClear(),
    SDL_SetRenderClipRect: () => mocks.setClipRect(),
    SDL_RenderGeometry: () => mocks.renderGeometry(),
    SDL_RenderPresent: () => mocks.renderPresent(),
    SDL_DestroyRenderer: () => mocks.destroyRenderer(),
  },
}));

const { GpuRenderer } = (await import(
  `${import.meta.dir}/renderer.ts?mocked=${Date.now()}`
)) as typeof import("./renderer.ts");

afterAll(() => {
  mock.module("@vulcania/bindings", () => ({ ...realBindings }));
});

describe("GpuRenderer unit coverage", () => {
  beforeEach(() => {
    mocks = createGpuSdlMocks();
  });

  test("falls back to SDL_CreateRenderer and throws if both fail", () => {
    mocks.createWithProps.mockImplementationOnce(() => null);

    const r = new GpuRenderer(FAKE_WINDOW);
    expect(mocks.clearError).toHaveBeenCalledTimes(1);
    expect(mocks.createRenderer).toHaveBeenCalledTimes(1);
    expect(r.renderer).toBe(FAKE_RENDERER);
    r.destroy();
    expect(mocks.destroyRenderer).toHaveBeenCalledTimes(1);

    mocks.createWithProps.mockImplementationOnce(() => null);
    mocks.createRenderer.mockImplementationOnce(() => null);
    expect(() => new GpuRenderer(FAKE_WINDOW)).toThrow(
      "GpuRenderer: mock gpu error"
    );
  });

  test("throws on beginFrame clear, flushBatch geometry, and present errors", () => {
    const r = new GpuRenderer(FAKE_WINDOW);

    mocks.renderClear.mockImplementationOnce(() => false);
    expect(() => r.beginFrame()).toThrow("SDL_RenderClear: mock gpu error");

    r.beginFrame();
    r.fillRect({ x: 0, y: 0, w: 10, h: 10, color: 0xffffffff });
    mocks.renderGeometry.mockImplementationOnce(() => false);
    expect(() => r.flush()).toThrow("SDL_RenderGeometry: mock gpu error");

    r.beginFrame();
    r.fillRect({ x: 0, y: 0, w: 10, h: 10, color: 0xffffffff });
    mocks.renderPresent.mockImplementationOnce(() => false);
    expect(() => r.present()).toThrow("SDL_RenderPresent: mock gpu error");

    r.destroy();
  });

  test("handles clip stack push/pop including empty pop and SDL errors", () => {
    const r = new GpuRenderer(FAKE_WINDOW);

    r.popClip();
    expect(mocks.setClipRect).not.toHaveBeenCalled();

    r.pushClip({ x: 1, y: 2, w: 30, h: 40 });
    expect(mocks.setClipRect).toHaveBeenCalledTimes(1);

    r.popClip();
    expect(mocks.setClipRect).toHaveBeenCalledTimes(2);

    mocks.setClipRect.mockImplementationOnce(() => false);
    expect(() => r.pushClip({ x: 0, y: 0, w: 10, h: 10 })).toThrow(
      "SDL_SetRenderClipRect: mock gpu error"
    );

    mocks.setClipRect.mockImplementationOnce(() => false);
    expect(() => r.popClip()).toThrow("SDL_SetRenderClipRect: mock gpu error");

    r.destroy();
  });

  test("handles fillTriangles batching, early return, stats, flush, and buffer growth", () => {
    const r = new GpuRenderer(FAKE_WINDOW);
    r.beginFrame();

    r.drawTexture({ texture: FAKE_TEXTURE, x: 0, y: 0, w: 8, h: 8 });
    r.fillTriangles({ positions: [], color: 0xffffffff });
    r.fillTriangles({ positions: [0, 0, 0, 0], color: 0xffffffff });

    r.fillTriangles({
      positions: [0, 0, 10, 0, 0, 10],
      color: 0xff00ff00,
    });
    r.flush();
    expect(r.stats.drawCalls).toBe(2);
    expect(r.stats.vertices).toBe(7);

    const manyPositions = new Array<number>(66_000 * 2).fill(0);
    r.fillTriangles({ positions: manyPositions, color: 0xffffffff });
    r.flush();
    expect(r.stats.drawCalls).toBe(3);

    r.beginFrame();
    const hugeTriangles = new Array<number>(132_000 * 2).fill(0);
    r.fillTriangles({ positions: hugeTriangles, color: 0xffffffff });
    r.flush();
    expect(r.stats.drawCalls).toBe(1);

    r.destroy();
  });

  test("applies render scale when window pixelDensity differs from 1", () => {
    mocks.getPixelDensity.mockImplementationOnce(() => 2);
    const r = new GpuRenderer(FAKE_WINDOW);
    expect(r.pixelDensity).toBe(2);
    expect(mocks.setRenderScale).toHaveBeenCalledTimes(1);
    r.destroy();
  });

  test("grows index buffer when requested indices exceed capacity (defensive guard)", () => {
    const r = new GpuRenderer(FAKE_WINDOW);
    const internals = r as unknown as {
      indexData: Int32Array;
      ensureCapacity: (vertices: number, indices: number) => void;
    };
    const oldLength = internals.indexData.length;
    internals.ensureCapacity(1, oldLength + 10);
    expect(internals.indexData.length).toBeGreaterThan(oldLength);
    r.destroy();
  });

  test("draws fillRoundedRect, fillArc, and fillRing and flushes open textured batch", () => {
    const r = new GpuRenderer(FAKE_WINDOW);
    r.beginFrame();

    // Open textured batch -> fillRoundedRect flushes it
    r.drawTexture({ texture: FAKE_TEXTURE, x: 0, y: 0, w: 4, h: 4 });
    r.fillRoundedRect({
      x: 10,
      y: 20,
      w: 100,
      h: 50,
      radius: 12,
      color: 0xff112233,
    });

    // Open textured batch -> fillArc zero sweep returns early after flushing
    r.drawTexture({ texture: FAKE_TEXTURE, x: 0, y: 0, w: 4, h: 4 });
    r.fillArc({
      cx: 50,
      cy: 50,
      radius: 20,
      startAngle: 0,
      endAngle: 0,
      color: 0xffffffff,
    });
    r.fillArc({
      cx: 50,
      cy: 50,
      radius: 20,
      startAngle: 0,
      endAngle: Math.PI / 2,
      color: 0xff00ff00,
      segments: 16,
    });

    // Open textured batch -> fillRing zero sweep returns early after flushing
    r.drawTexture({ texture: FAKE_TEXTURE, x: 0, y: 0, w: 4, h: 4 });
    r.fillRing({
      cx: 50,
      cy: 50,
      innerRadius: 10,
      radius: 20,
      startAngle: 1,
      endAngle: 1,
      color: 0xffffffff,
    });
    r.fillRing({
      cx: 50,
      cy: 50,
      innerRadius: 10,
      radius: 20,
      startAngle: 0,
      endAngle: Math.PI,
      color: 0xff0000ff,
      segments: 16,
    });

    r.flush();
    expect(r.stats.drawCalls).toBe(6);
    expect(r.stats.vertices).toBeGreaterThan(0);

    r.destroy();
  });
});
