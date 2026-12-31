import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from "bun:test";
import * as realGenerate from "./generate.ts";
import { TARGETS } from "./targets.ts";

const origGenerateTarget = realGenerate.generateTarget;
const mockGenerateTarget = mock(async () => {});

mock.module("./generate.ts", () => ({
  ...realGenerate,
  generateTarget: mockGenerateTarget,
}));

async function flush(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
}

describe("codegen CLI index.ts", () => {
  const originalArgv = process.argv;
  let errSpy: ReturnType<typeof spyOn>;
  let exitSpy: ReturnType<typeof spyOn>;

  beforeEach(() => {
    mockGenerateTarget.mockReset();
    mockGenerateTarget.mockResolvedValue(undefined);
    errSpy = spyOn(console, "error").mockImplementation(() => {});
    exitSpy = spyOn(process, "exit").mockImplementation(
      (() => undefined) as unknown as typeof process.exit
    );
  });

  afterEach(() => {
    process.argv = originalArgv;
    errSpy.mockRestore();
    exitSpy.mockRestore();
  });

  afterAll(() => {
    mock.module("./generate.ts", () => ({
      ...realGenerate,
      generateTarget: origGenerateTarget,
    }));
  });

  it("generates all targets when argv[2] is 'all'", async () => {
    process.argv = ["bun", "index.ts", "all", "--check"];
    await import(`./index.ts?case=all-${Date.now()}`);
    await flush();
    expect(mockGenerateTarget).toHaveBeenCalledTimes(
      Object.keys(TARGETS).length
    );
    expect(mockGenerateTarget).toHaveBeenCalledWith(TARGETS.sdl, true);
  });

  it("generates a single named target", async () => {
    process.argv = ["bun", "index.ts", "image"];
    await import(`./index.ts?case=image-${Date.now()}`);
    await flush();
    expect(mockGenerateTarget).toHaveBeenCalledTimes(1);
    expect(mockGenerateTarget).toHaveBeenCalledWith(TARGETS.image, false);
  });

  it("prints usage and exits 1 for unknown target", async () => {
    process.argv = ["bun", "index.ts", "bogus"];
    await import(`./index.ts?case=bogus-${Date.now()}`);
    await flush();
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining("usage: codegen"));
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("logs error message and exits 1 when generateTarget throws Error", async () => {
    mockGenerateTarget.mockRejectedValueOnce(new Error("boom"));
    process.argv = ["bun", "index.ts", "sdl"];
    await import(`./index.ts?case=err-${Date.now()}`);
    await flush();
    expect(errSpy).toHaveBeenCalledWith("boom");
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("logs non-Error thrown value and exits 1", async () => {
    mockGenerateTarget.mockRejectedValueOnce("raw-failure");
    process.argv = ["bun", "index.ts", "sdl"];
    await import(`./index.ts?case=raw-${Date.now()}`);
    await flush();
    expect(errSpy).toHaveBeenCalledWith("raw-failure");
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
