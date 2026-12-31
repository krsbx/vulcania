import { beforeEach, describe, expect, mock, test } from "bun:test";

interface FakeFontCall {
  renderer: unknown;
  path: string;
  size: number;
  density: number;
}

const constructedFonts: FakeFontCall[] = [];
const destroyedPaths: string[] = [];

class FakeTtfFont {
  public readonly path: string;
  public readonly size: number;
  public readonly density: number;
  public destroyed = false;

  public constructor(
    renderer: unknown,
    path: string,
    size: number,
    density: number
  ) {
    this.path = path;
    this.size = size;
    this.density = density;
    constructedFonts.push({ renderer, path, size, density });
  }

  public destroy(): void {
    this.destroyed = true;
    destroyedPaths.push(this.path);
  }
}

mock.module("@vulcania/gpu", () => ({
  TtfFont: FakeTtfFont,
}));

const { FALLBACK_FONT_SIZE, FontManager, fallbackFontPath } = await import(
  "./fonts.ts"
);

beforeEach(() => {
  constructedFonts.length = 0;
  destroyedPaths.length = 0;
});

describe("fallbackFontPath", () => {
  test("prefers VULCANIA_FONT_PATH env var when set", () => {
    const prev = process.env.VULCANIA_FONT_PATH;
    process.env.VULCANIA_FONT_PATH = "/custom/font.ttf";
    try {
      expect(fallbackFontPath()).toBe("/custom/font.ttf");
    } finally {
      if (prev === undefined) {
        delete process.env.VULCANIA_FONT_PATH;
      } else {
        process.env.VULCANIA_FONT_PATH = prev;
      }
    }
  });

  test("returns a non-empty .ttf path when env var is unset", () => {
    const prev = process.env.VULCANIA_FONT_PATH;
    delete process.env.VULCANIA_FONT_PATH;
    try {
      const path = fallbackFontPath();
      expect(path.length).toBeGreaterThan(0);
      expect(path.toLowerCase().endsWith(".ttf")).toBe(true);
    } finally {
      if (prev !== undefined) {
        process.env.VULCANIA_FONT_PATH = prev;
      }
    }
  });

  test("returns platform-specific paths for win32 and linux", () => {
    const prevEnv = process.env.VULCANIA_FONT_PATH;
    const prevWindir = process.env.WINDIR;
    const prevPlatform = Object.getOwnPropertyDescriptor(process, "platform");
    delete process.env.VULCANIA_FONT_PATH;
    try {
      Object.defineProperty(process, "platform", {
        value: "win32",
        configurable: true,
      });
      process.env.WINDIR = "D:\\Win";
      expect(fallbackFontPath()).toBe("D:\\Win\\Fonts\\arial.ttf");

      delete process.env.WINDIR;
      expect(fallbackFontPath()).toBe("C:\\Windows\\Fonts\\arial.ttf");

      Object.defineProperty(process, "platform", {
        value: "linux",
        configurable: true,
      });
      expect(fallbackFontPath()).toBe(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
      );
    } finally {
      if (prevPlatform) {
        Object.defineProperty(process, "platform", prevPlatform);
      }
      if (prevEnv === undefined) {
        delete process.env.VULCANIA_FONT_PATH;
      } else {
        process.env.VULCANIA_FONT_PATH = prevEnv;
      }
      if (prevWindir === undefined) {
        delete process.env.WINDIR;
      } else {
        process.env.WINDIR = prevWindir;
      }
    }
  });
});

describe("FontManager", () => {
  test("has always returns true for default and registered names", () => {
    const manager = new FontManager({ mono: { path: "/m.ttf", size: 14 } });
    expect(manager.has("default")).toBe(true);
    expect(manager.has("mono")).toBe(true);
    expect(manager.has("serif")).toBe(false);
  });

  test("materialize builds registered fonts and fallback default", () => {
    const renderer = { id: 1 } as never;
    const manager = new FontManager({ mono: { path: "/mono.ttf", size: 14 } });
    const winFonts = manager.materialize(renderer, 2);

    expect(constructedFonts).toHaveLength(2);
    expect(constructedFonts[0]).toEqual({
      renderer,
      path: "/mono.ttf",
      size: 14,
      density: 2,
    });
    expect(constructedFonts[1]?.size).toBe(FALLBACK_FONT_SIZE);
    expect(constructedFonts[1]?.density).toBe(2);

    expect(winFonts.has("mono")).toBe(true);
    expect(winFonts.has("default")).toBe(true);
    expect(winFonts.has("unknown")).toBe(false);
    expect(winFonts.get("default")).toBe(winFonts.default);
    expect(() => winFonts.get("unknown")).toThrow(
      "[FontManager] Font not found: unknown"
    );

    winFonts.destroy();
    expect(destroyedPaths).toHaveLength(2);
    expect(winFonts.has("mono")).toBe(false);
    expect(winFonts.has("default")).toBe(false);
  });

  test("materialize uses registered default without constructing fallback", () => {
    const renderer = { id: 2 } as never;
    const manager = new FontManager({
      default: { path: "/app.ttf", size: 16 },
    });
    const winFonts = manager.materialize(renderer);

    expect(constructedFonts).toHaveLength(1);
    expect(constructedFonts[0]).toEqual({
      renderer,
      path: "/app.ttf",
      size: 16,
      density: 1,
    });
    expect(winFonts.get("default")).toBe(winFonts.default);
  });
});
