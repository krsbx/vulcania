import { describe, expect, it } from "bun:test";
import { Ini } from "./index.ts";

describe("Ini", () => {
  it("throws when called without new", () => {
    const callWithoutNew = Ini as unknown as (json: Record<string, unknown>) => unknown;
    expect(() => callWithoutNew({ a: 1 })).toThrow(TypeError);
  });

  it("assigns properties and exposes non-enumerable serialization methods", () => {
    const ini = new Ini({
      Section: {
        Key: "Value",
        Flag: true,
      },
    });

    expect(ini.Section.Key).toBe("Value");
    expect(Object.keys(ini)).toEqual(["Section"]);

    const expected = "[Section]\nKey=Value\nFlag=true\n";
    expect(ini.toString()).toBe(expected);
    expect(ini.toJson()).toBe(expected);

    const inspectFn = (
      ini as unknown as Record<symbol, () => string>
    )[Symbol.for("nodejs.util.inspect.custom")];
    expect(inspectFn?.call(ini)).toBe(expected);
  });
});
