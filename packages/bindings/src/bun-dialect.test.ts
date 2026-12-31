import { describe, expect, test } from "bun:test";
import { toBunDefs } from "./bun-dialect.ts";
import type { FnDef } from "./resolve-defs.ts";

describe("toBunDefs", () => {
  test("maps backend-neutral node:ffi type names to bun:ffi names", () => {
    const defs = {
      fn_scalars: {
        arguments: [
          "bool",
          "int8",
          "uint8",
          "int16",
          "uint16",
          "int32",
          "uint32",
          "int64",
          "uint64",
        ],
        return: "float",
      },
      fn_aliases: {
        arguments: ["double", "string", "pointer", "ptr", "str", "char"],
        return: "void",
      },
      fn_buffers: {
        arguments: ["buffer", "arraybuffer", "function"],
        return: "u32",
      },
    } as const satisfies Record<string, FnDef>;

    const bunDefs = toBunDefs(defs);

    expect(bunDefs.fn_scalars).toEqual({
      args: ["bool", "i8", "u8", "i16", "u16", "i32", "u32", "i64", "u64"],
      returns: "f32",
    });
    expect(bunDefs.fn_aliases).toEqual({
      args: ["f64", "cstring", "pointer", "pointer", "cstring", "char"],
      returns: "void",
    });
    expect(bunDefs.fn_buffers).toEqual({
      args: ["buffer", "buffer", "function"],
      returns: "u32",
    });
  });

  test("returns empty object for empty defs table", () => {
    expect(toBunDefs({})).toEqual({});
  });

  test("throws on unknown argument or return type", () => {
    const badArg = {
      oops: { arguments: ["bogus" as "u32"], return: "void" as const },
    };
    expect(() => toBunDefs(badArg)).toThrow(/unknown type "bogus" \(in oops\)/);

    const badRet = {
      badRet: { arguments: [] as const, return: "nope" as "void" },
    };
    expect(() => toBunDefs(badRet)).toThrow(/unknown type "nope" \(in badRet\)/);
  });
});
