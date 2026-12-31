import { describe, expect, it } from "bun:test";
import { Toml } from "./index.ts";

describe("Toml", () => {
  it("throws when called without new", () => {
    const callWithoutNew = Toml as unknown as (json: Record<string, unknown>) => unknown;
    expect(() => callWithoutNew({ a: 1 })).toThrow(TypeError);
  });

  it("assigns properties and exposes non-enumerable serialization methods", () => {
    const toml = new Toml({
      name: "app",
      port: 3000,
    });

    expect(toml.name).toBe("app");
    expect(Object.keys(toml)).toEqual(["name", "port"]);

    const expected = 'name="app"\nport=3000\n';
    expect(toml.toString()).toBe(expected);
    expect(toml.toJson()).toBe(expected);

    const inspectFn = (
      toml as unknown as Record<symbol, () => string>
    )[Symbol.for("nodejs.util.inspect.custom")];
    expect(inspectFn?.call(toml)).toBe(expected);
  });
});
