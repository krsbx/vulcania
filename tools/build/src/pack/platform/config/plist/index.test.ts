import { describe, expect, it } from "bun:test";
import { Plist } from "./index.ts";

describe("Plist", () => {
  it("throws when called without new", () => {
    const callWithoutNew = Plist as unknown as (json: Record<string, unknown>) => unknown;
    expect(() => callWithoutNew({ a: 1 })).toThrow(TypeError);
  });

  it("assigns properties and exposes non-enumerable serialization methods", () => {
    const plist = new Plist({
      CFBundleName: "Vulcania",
      NSHighResolutionCapable: true,
    });

    expect(plist.CFBundleName).toBe("Vulcania");
    expect(Object.keys(plist)).toEqual([
      "CFBundleName",
      "NSHighResolutionCapable",
    ]);

    const xml = plist.toString();
    expect(xml).toContain("<key>CFBundleName</key>");
    expect(xml).toContain("<string>Vulcania</string>");
    expect(plist.toJson()).toBe(xml);

    const inspectFn = (
      plist as unknown as Record<symbol, () => string>
    )[Symbol.for("nodejs.util.inspect.custom")];
    expect(inspectFn?.call(plist)).toBe(xml);
  });
});
