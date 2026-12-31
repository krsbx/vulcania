import { describe, expect, it } from "bun:test";
import type { DefineConstant } from "../defines.ts";
import { generateCoreKeycodes } from "./keycodes.ts";

const ALL_KEYCODES: DefineConstant[] = [
  { name: "SDLK_BACKSPACE", value: 0x08, hex: true },
  { name: "SDLK_TAB", value: 0x09, hex: true },
  { name: "SDLK_RETURN", value: 0x0d, hex: true },
  { name: "SDLK_SPACE", value: 0x20, hex: true },
  { name: "SDLK_DELETE", value: 0x7f, hex: true },
  { name: "SDLK_HOME", value: 0x4000004a, hex: true },
  { name: "SDLK_END", value: 0x4000004d, hex: true },
  { name: "SDLK_RIGHT", value: 0x4000004f, hex: true },
  { name: "SDLK_LEFT", value: 0x40000050, hex: true },
  { name: "SDLK_DOWN", value: 0x40000051, hex: true },
  { name: "SDLK_UP", value: 0x40000052, hex: true },
  { name: "SDLK_A", value: 0x61, hex: true },
  { name: "SDLK_C", value: 0x63, hex: true },
  { name: "SDLK_V", value: 0x76, hex: true },
  { name: "SDLK_X", value: 0x78, hex: true },
];

describe("generateCoreKeycodes", () => {
  it("emits KeyCode map using uppercase hex literals", () => {
    const out = generateCoreKeycodes(ALL_KEYCODES);
    expect(out).toContain("export const KeyCode = {");
    expect(out).toContain("  Backspace: 0x8, // SDLK_BACKSPACE");
    expect(out).toContain("  Home: 0x4000004A, // SDLK_HOME");
    expect(out).toContain("  X: 0x78, // SDLK_X");
    expect(out).toContain(
      "export type KeyCode = (typeof KeyCode)[keyof typeof KeyCode];"
    );
  });

  it("throws when a required SDLK_ define is missing", () => {
    expect(() => generateCoreKeycodes(ALL_KEYCODES.slice(1))).toThrow(
      "SDLK_BACKSPACE missing from the scanned defines"
    );
  });
});
