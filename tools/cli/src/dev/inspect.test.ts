import type { App } from "@vulcania/app";
import * as devtools from "@vulcania/devtools";
import type { InspectHandle } from "@vulcania/devtools";
import { describe, expect, it, spyOn } from "bun:test";
import { inspectVulcania } from "./inspect.ts";

describe("inspectVulcania", () => {
  it("delegates to @vulcania/devtools inspect", () => {
    const fakeHandle = { port: 6060, close: async () => {} } as InspectHandle;
    const inspectSpy = spyOn(devtools, "inspect").mockReturnValue(fakeHandle);

    try {
      const app = {} as App;
      const options = { port: 6060 };
      const result = inspectVulcania(app, options);

      expect(result).toBe(fakeHandle);
      expect(inspectSpy).toHaveBeenCalledWith(app, options);
    } finally {
      inspectSpy.mockRestore();
    }
  });
});
