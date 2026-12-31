import * as realBindings from "@vulcania/bindings";
import type { RendererHandle, TextureHandle } from "@vulcania/gpu";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Worker as NodeWorker } from "node:worker_threads";
import {
  probeImageFormatAsync,
  terminateImageWorker,
} from "./async.ts";
import { WORKER_STATE } from "./constants.ts";
import { ImageProbeFormat, ImageSaveFormat, ImageWorkerOp } from "./enums.ts";
import type { SurfaceHandle, WorkerRequest } from "./types.ts";

let hasImageDylib = false;
try {
  hasImageDylib = typeof realBindings.image.IMG_Version === "function";
} catch {
  hasImageDylib = false;
}

const FAKE_RENDERER = { __brand: "Renderer" } as unknown as RendererHandle;
const FAKE_TEXTURE = { __brand: "Texture" } as unknown as TextureHandle;

interface SdlUploadMocks {
  createTexture: ReturnType<typeof mock<() => TextureHandle | null>>;
  destroySurface: ReturnType<typeof mock<() => void>>;
  getError: ReturnType<typeof mock<() => string>>;
}

function createSdlUploadMocks(): SdlUploadMocks {
  return {
    createTexture: mock((): TextureHandle | null => FAKE_TEXTURE),
    destroySurface: mock(() => {}),
    getError: mock(() => "upload failed"),
  };
}

let uploadMocks: SdlUploadMocks = createSdlUploadMocks();

mock.module("@vulcania/bindings", () => ({
  ...realBindings,
  sdl: {
    SDL_CreateTextureFromSurface: () => uploadMocks.createTexture(),
    SDL_DestroySurface: () => uploadMocks.destroySurface(),
    SDL_GetError: () => uploadMocks.getError(),
  },
}));

const mockedAsync = (await import(
  `${import.meta.dir}/async.ts?mocked=${Date.now()}`
)) as typeof import("./async.ts");

function installMockWorker(
  handler: (req: WorkerRequest) => unknown
): WorkerRequest[] {
  const received: WorkerRequest[] = [];
  WORKER_STATE.worker = {
    postMessage: (req: WorkerRequest) => {
      received.push(req);
      const job = WORKER_STATE.pending.get(req.id);
      if (!job) return;
      WORKER_STATE.pending.delete(req.id);
      job.resolve(handler(req) as never);
    },
    terminate: () => Promise.resolve(0),
  } as unknown as NodeWorker;
  return received;
}

beforeEach(() => {
  uploadMocks = createSdlUploadMocks();
});

afterEach(() => {
  WORKER_STATE.worker = null;
  WORKER_STATE.pending.clear();
});

afterAll(async () => {
  await terminateImageWorker();
  mock.module("@vulcania/bindings", () => ({ ...realBindings }));
});

describe("image workers async", () => {
  test("terminateImageWorker is a safe no-op when idle", async () => {
    await terminateImageWorker();
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("terminateImageWorker rejects pending jobs and resets state", async () => {
    let terminated = false;
    WORKER_STATE.worker = {
      terminate: () => {
        terminated = true;
        return Promise.resolve(0);
      },
    } as unknown as NodeWorker;

    const pendingPromise = new Promise<void>((resolve, reject) => {
      WORKER_STATE.pending.set(42, {
        resolve: () => resolve(),
        reject,
      });
    });

    await terminateImageWorker();

    await expect(pendingPromise).rejects.toThrow(/Image worker terminated/);
    expect(terminated).toBe(true);
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("dispatches decode/save/animation/probe requests through worker", async () => {
    const received = installMockWorker((req) => {
      switch (req.type) {
        case ImageWorkerOp.LoadFile:
          return 101;
        case ImageWorkerOp.LoadMemory:
          return 102;
        case ImageWorkerOp.LoadSizedSvg:
          return 103;
        case ImageWorkerOp.SaveFile:
          return undefined;
        case ImageWorkerOp.LoadAnimation:
          return 201;
        case ImageWorkerOp.ProbeFormat:
          return ImageProbeFormat.Png;
      }
    });

    const surface = await mockedAsync.decodeImageAsync("/tmp/a.png");
    expect(Number(surface)).toBe(101);
    expect(received[0]).toMatchObject({
      type: ImageWorkerOp.LoadFile,
      file: "/tmp/a.png",
    });

    const sourceBytes = new Uint8Array([1, 2, 3, 4]);
    const memSurface = await mockedAsync.decodeImageFromMemoryAsync(
      sourceBytes,
      "PNG"
    );
    expect(Number(memSurface)).toBe(102);
    expect(received[1]).toMatchObject({
      type: ImageWorkerOp.LoadMemory,
      format: "PNG",
    });
    expect(sourceBytes).toEqual(new Uint8Array([1, 2, 3, 4]));

    const svgSurface = await mockedAsync.decodeSizedSvgAsync(
      "/tmp/icon.svg",
      64,
      32
    );
    expect(Number(svgSurface)).toBe(103);
    expect(received[2]).toMatchObject({
      type: ImageWorkerOp.LoadSizedSvg,
      file: "/tmp/icon.svg",
      width: 64,
      height: 32,
    });

    await mockedAsync.saveImageAsync(
      55 as unknown as SurfaceHandle,
      "/tmp/out.jpg",
      {
        format: ImageSaveFormat.Jpg,
        quality: 85,
      }
    );
    expect(received[3]).toMatchObject({
      type: ImageWorkerOp.SaveFile,
      surfacePtr: 55,
      file: "/tmp/out.jpg",
      format: ImageSaveFormat.Jpg,
      quality: 85,
    });

    const anim = await mockedAsync.loadAnimationAsync("/tmp/anim.gif");
    expect(Number(anim)).toBe(201);
    expect(received[4]).toMatchObject({
      type: ImageWorkerOp.LoadAnimation,
      file: "/tmp/anim.gif",
    });

    const probed = await mockedAsync.probeImageFormatAsync("/tmp/a.png");
    expect(probed).toBe(ImageProbeFormat.Png);
  });

  test("loadImageTextureAsync and loadImageTextureFromMemoryAsync upload and destroy surface", async () => {
    installMockWorker(() => 777);

    const tex1 = await mockedAsync.loadImageTextureAsync(
      FAKE_RENDERER,
      "/tmp/a.png"
    );
    expect(tex1).toBe(FAKE_TEXTURE);
    expect(uploadMocks.destroySurface).toHaveBeenCalledTimes(1);

    const tex2 = await mockedAsync.loadImageTextureFromMemoryAsync(
      FAKE_RENDERER,
      new Uint8Array([1, 2]),
      "PNG"
    );
    expect(tex2).toBe(FAKE_TEXTURE);
    expect(uploadMocks.destroySurface).toHaveBeenCalledTimes(2);

    uploadMocks.createTexture.mockImplementationOnce(() => null);
    await expect(
      mockedAsync.loadImageTextureAsync(FAKE_RENDERER, "/tmp/fail.png")
    ).rejects.toThrow("SDL_CreateTextureFromSurface: upload failed");
    expect(uploadMocks.destroySurface).toHaveBeenCalledTimes(3);
  });

  test.skipIf(!hasImageDylib)(
    "probeImageFormatAsync rejects for missing file and returns null for unknown format",
    async () => {
      await expect(
        probeImageFormatAsync("/tmp/vulcania-does-not-exist-test-image.png")
      ).rejects.toThrow(/Couldn't open/);

      const dir = mkdtempSync(join(tmpdir(), "vulcania-image-probe-"));
      const unknownPath = join(dir, "plain.txt");
      writeFileSync(unknownPath, "not an image");
      try {
        const result = await probeImageFormatAsync(unknownPath);
        expect(result).toBeNull();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  );
});
