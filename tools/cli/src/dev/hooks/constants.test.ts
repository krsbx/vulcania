import { describe, expect, it } from "bun:test";
import {
  APP_SPECIFIER,
  BUN_NAMESPACE,
  HOOKED_SPECIFIER,
  PATH_SPECIFIER,
  SHIM_URL,
} from "./constants.ts";

describe("dev hooks constants", () => {
  it("defines expected specifiers and namespaces", () => {
    expect(APP_SPECIFIER).toBe("@vulcania/app");
    expect(SHIM_URL).toBe("vulcania-dev:app");
    expect(BUN_NAMESPACE).toBe("vulcania-dev");
  });

  it("matches path and hooked specifiers accurately", () => {
    expect(PATH_SPECIFIER.test("./a.ts")).toBe(true);
    expect(PATH_SPECIFIER.test("../b.ts")).toBe(true);
    expect(PATH_SPECIFIER.test("/abs/c.ts")).toBe(true);
    expect(PATH_SPECIFIER.test("file:///d.ts")).toBe(true);
    expect(PATH_SPECIFIER.test("#internal")).toBe(true);
    expect(PATH_SPECIFIER.test("@vulcania/app")).toBe(false);

    expect(HOOKED_SPECIFIER.test("@vulcania/app")).toBe(true);
    expect(HOOKED_SPECIFIER.test("./a.ts")).toBe(true);
    expect(HOOKED_SPECIFIER.test("lodash")).toBe(false);
  });
});
