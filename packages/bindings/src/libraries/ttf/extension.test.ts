import { describe, expect, test } from "bun:test";
import {
  ttfExtension,
  ttfExtensionDefs,
  type TtfExtensionSymbols,
} from "./extension.ts";
import type { SDL_Surface, TTF_Font } from "./generated/types.ts";

describe("ttf extension", () => {
  test("ttfExtensionDefs defines TTF_RenderText_Blended signature", () => {
    expect(ttfExtensionDefs.TTF_RenderText_Blended).toEqual({
      arguments: ["pointer", "string", "u64", "u32"],
      return: "pointer",
    });
  });

  test("ttfExtension forwards args with default length 0", () => {
    const calls: unknown[][] = [];
    const fakeSurface = { __surface: 1 } as unknown as SDL_Surface;
    const fakeFont = { __font: 1 } as unknown as TTF_Font;

    const symbols = {
      TTF_RenderText_Blended: (...args: unknown[]): SDL_Surface | null => {
        calls.push(args);
        return fakeSurface;
      },
    } as unknown as TtfExtensionSymbols;

    const wrapped = ttfExtension(symbols);
    const out = wrapped.TTF_RenderText_Blended({
      font: fakeFont,
      text: "Hello",
      color: 0xff00ff00,
    });

    expect(out).toBe(fakeSurface);
    expect(calls).toEqual([[fakeFont, "Hello", 0, 0xff00ff00]]);
  });

  test("ttfExtension forwards explicit length and propagates null return", () => {
    const calls: unknown[][] = [];
    const fakeFont = { __font: 2 } as unknown as TTF_Font;

    const symbols = {
      TTF_RenderText_Blended: (...args: unknown[]): SDL_Surface | null => {
        calls.push(args);
        return null;
      },
    } as unknown as TtfExtensionSymbols;

    const wrapped = ttfExtension(symbols);
    const out = wrapped.TTF_RenderText_Blended({
      font: fakeFont,
      text: "Hello world",
      length: 5,
      color: 0x11223344,
    });

    expect(out).toBeNull();
    expect(calls).toEqual([[fakeFont, "Hello world", 5, 0x11223344]]);
  });
});
