import { describe, expect, it } from "bun:test";
import { lazyLoadFfiPlugin } from "./ffi.ts";

function callResolveId(source: string): unknown {
  const fn = lazyLoadFfiPlugin.resolveId;
  if (typeof fn !== "function") throw new Error("resolveId not callable");
  return (fn as (source: string) => unknown)(source);
}

function callLoad(id: string): unknown {
  const fn = lazyLoadFfiPlugin.load;
  if (typeof fn !== "function") throw new Error("load not callable");
  return (fn as (id: string) => unknown)(id);
}

describe("lazyLoadFfiPlugin", () => {
  it("resolves bun:ffi and node:ffi to virtual ids", () => {
    expect(callResolveId("bun:ffi")).toBe("\0lazy-load-ffi:bun:ffi");
    expect(callResolveId("node:ffi")).toBe("\0lazy-load-ffi:node:ffi");
  });

  it("returns null for unrelated imports", () => {
    expect(callResolveId("node:fs")).toBeNull();
    expect(callResolveId("bun:test")).toBeNull();
  });

  it("returns null from load for non-virtual ids", () => {
    expect(callLoad("node:ffi")).toBeNull();
    expect(callLoad("\0other:bun:ffi")).toBeNull();
  });

  it("loads lazy getBuiltinModule wrapper for virtual ids", () => {
    expect(callLoad("\0lazy-load-ffi:bun:ffi")).toEqual({
      code: 'module.exports = process.getBuiltinModule("bun:ffi") ?? {};',
    });
    expect(callLoad("\0lazy-load-ffi:node:ffi")).toEqual({
      code: 'module.exports = process.getBuiltinModule("node:ffi") ?? {};',
    });
  });
});
