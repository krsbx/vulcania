import { describe, expect, mock, test } from "bun:test";
import type { FnDef } from "./resolve-defs.ts";

mock.module("node:ffi", () => ({
  toString: (addr: bigint): string => `str@${addr.toString()}`,
}));

const { wrapStringReturns } = await import("./string-returns.ts");

describe("wrapStringReturns", () => {
  test("passes non-string defs through untouched", () => {
    const rawNum = (): number => 123;
    const defs = {
      getNum: { arguments: [] as const, return: "i32" as const },
    } satisfies Record<string, FnDef>;

    const wrapped = wrapStringReturns(defs, { getNum: rawNum });
    expect(wrapped.getNum).toBe(rawNum);
    expect(wrapped.getNum()).toBe(123);
  });

  test("preserves string return values and maps null/undefined to null", () => {
    const defs = {
      alreadyStr: { arguments: [] as const, return: "string" as const },
      returnsNull: { arguments: [] as const, return: "string" as const },
      returnsUndef: { arguments: [] as const, return: "string" as const },
      returnsPtr: { arguments: [] as const, return: "string" as const },
    } satisfies Record<string, FnDef>;

    const wrapped = wrapStringReturns(defs, {
      alreadyStr: (): unknown => "hello",
      returnsNull: (): unknown => null,
      returnsUndef: (): unknown => undefined,
      returnsPtr: (): unknown => 4096,
    });

    expect(wrapped.alreadyStr()).toBe("hello");
    expect(wrapped.returnsNull()).toBeNull();
    expect(wrapped.returnsUndef()).toBeNull();
    expect(wrapped.returnsPtr()).toBe("str@4096");
  });
});
