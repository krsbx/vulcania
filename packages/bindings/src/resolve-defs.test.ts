import { describe, expect, test } from "bun:test";
import { handle, resolveDefs } from "./resolve-defs.ts";

describe("resolve-defs", () => {
  test("handle() returns plain 'pointer' string at runtime", () => {
    const slot = handle<{ readonly __brand: "Demo" }>();
    expect(slot).toBe("pointer");
  });

  test("resolveDefs copies source table when no extension provided", () => {
    const source = {
      a: { arguments: ["i32"] as const, return: "void" as const },
    };
    const merged = resolveDefs(source);
    expect(merged).toEqual(source);
    expect(merged).not.toBe(source);
  });

  test("resolveDefs merges object extension", () => {
    const source = {
      a: { arguments: ["i32"] as const, return: "void" as const },
    };
    const ext = {
      b: { arguments: ["string"] as const, return: "bool" as const },
    };
    expect(resolveDefs(source, ext)).toEqual({ ...source, ...ext });
  });

  test("resolveDefs merges function extension receiving source", () => {
    const source = {
      a: { arguments: ["i32"] as const, return: "void" as const },
    };
    let received: typeof source | null = null;
    const merged = resolveDefs(source, (symbols) => {
      received = symbols;
      return {
        b: { arguments: [] as const, return: "u32" as const },
      };
    });
    expect(received as typeof source | null).toBe(source);
    expect(Object.keys(merged)).toEqual(["a", "b"]);
  });

  test("resolveDefs throws on duplicate function name", () => {
    const source = {
      dup: { arguments: [] as const, return: "void" as const },
    };
    const ext = {
      dup: { arguments: ["u32"] as const, return: "void" as const },
    };
    expect(() => resolveDefs(source, ext)).toThrow(
      /duplicate function "dup"/
    );
  });
});
