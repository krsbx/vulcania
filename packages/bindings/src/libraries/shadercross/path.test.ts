import { afterEach, describe, expect, test } from "bun:test";
import { resolveLibrary } from "./path.ts";

const ENV_VAR = "VULCANIA_SDL3_SHADERCROSS_PATH";
const previous = process.env[ENV_VAR];

afterEach(() => {
  if (previous === undefined) delete process.env[ENV_VAR];
  else process.env[ENV_VAR] = previous;
});

describe("shadercross resolveLibrary", () => {
  test(`honors ${ENV_VAR} override`, () => {
    const override = "/override/libSDL3_shadercross.dylib";
    process.env[ENV_VAR] = override;
    expect(resolveLibrary()).toBe(override);
  });
});
