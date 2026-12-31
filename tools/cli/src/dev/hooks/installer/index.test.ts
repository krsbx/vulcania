import { describe, expect, it, spyOn } from "bun:test";
import * as bunInstaller from "./bun.ts";
import { installDevHooks } from "./index.ts";

describe("installer/index installDevHooks", () => {
  it("selects the bun backend and forwards onFile", async () => {
    const spy = spyOn(bunInstaller, "installDevHooks").mockImplementation(
      () => {}
    );
    const onFile = (): void => {};
    try {
      await installDevHooks(onFile);
      expect(spy).toHaveBeenCalledWith(onFile);
    } finally {
      spy.mockRestore();
    }
  });
});
