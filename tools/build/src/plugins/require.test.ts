import { describe, expect, it } from "bun:test";
import { createRequirePlugin } from "./require.ts";

function callTransform(code: string, id: string): unknown {
  const fn = createRequirePlugin.transform;
  if (typeof fn !== "function") throw new Error("transform not callable");
  return (fn as (code: string, id: string) => unknown)(code, id);
}

describe("createRequirePlugin", () => {
  it("skips files inside node_modules", () => {
    const code = 'const req = createRequire(import.meta.url);\nreq("fs");';
    expect(callTransform(code, "/repo/node_modules/pkg/index.js")).toBeNull();
  });

  it("returns null when code has no createRequire call", () => {
    expect(callTransform('console.log("hi");', "/repo/src/index.ts")).toBeNull();
  });

  it("strips createRequire and rewrites alias calls to require", () => {
    const input =
      'const req = createRequire(import.meta.url);\nconst a = req("./a");\nconst b = req("./b");';
    const result = callTransform(input, "/repo/src/index.ts");
    expect(result).toEqual({
      code: '\nconst a = require("./a");\nconst b = require("./b");',
      map: null,
    });
  });
});
