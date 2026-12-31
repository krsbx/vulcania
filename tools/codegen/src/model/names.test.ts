import { describe, expect, it } from "bun:test";
import { camelize, pascalCase, stripPrefix } from "./names.ts";

describe("camelize", () => {
  it("converts snake_case and multiple underscores to camelCase", () => {
    expect(camelize("foo_bar")).toBe("fooBar");
    expect(camelize("sdl__init_flags_2")).toBe("sdlInitFlags2");
    expect(camelize("plain")).toBe("plain");
  });
});

describe("pascalCase", () => {
  it("converts snake_case to PascalCase", () => {
    expect(pascalCase("sdl_window")).toBe("SdlWindow");
    expect(pascalCase("ttf")).toBe("Ttf");
  });
});

describe("stripPrefix", () => {
  it("strips the longest matching prefix or leaves name intact", () => {
    expect(stripPrefix("SDL_TTF_VERSION", ["SDL_", "SDL_TTF_"])).toBe("VERSION");
    expect(stripPrefix("SDL_Init", ["SDL_", "SDL_TTF_"])).toBe("Init");
    expect(stripPrefix("IMG_Load", ["SDL_"])).toBe("IMG_Load");
  });
});
