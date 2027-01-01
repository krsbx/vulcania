import { describe, expect, it } from "bun:test";
import { Library } from "../enums.ts";
import { detectLibraries } from "./libraries.ts";

describe("detectLibraries", () => {
  it("always includes SDL3 for empty or unrelated code", () => {
    expect(detectLibraries("")).toEqual([Library.SDL3]);
    expect(detectLibraries("const x = 1; foo.bar();")).toEqual([Library.SDL3]);
  });

  it("ignores generated arrow wrappers and method-syntax wrappers", () => {
    const code = [
      "const bindings = {",
      "  IMG_Load:e=>n.IMG_Load(e.file),",
      "  IMG_LoadSized:(e,t)=>n.IMG_LoadSized(e,t),",
      "  TTF_GetText:e=>Rn(n.TTF_GetText(e.font)),",
      "  MIX_Init(t){return e.MIX_Init(t.flags)},",
      "  VVID_Open:e=>n.VVID_Open(e.path),",
      "};",
    ].join("\n");

    expect(detectLibraries(code)).toEqual([Library.SDL3]);
  });

  it("ignores uppercase constants and FFI definition tables", () => {
    const code = [
      "const opts = { TTF_STYLE_BOLD: 1, IMG_INIT_PNG: 2, MIX_INIT_OGG: 8 };",
      "const table = { IMG_Load: { arguments: ['ptr'] } };",
      "const ref = { TTF_STYLE_BOLD: x };",
    ].join("\n");

    expect(detectLibraries(code)).toEqual([Library.SDL3]);
  });

  it("detects each optional library via member call", () => {
    expect(detectLibraries("sdl.IMG_Load(path)")).toEqual([
      Library.SDL3,
      Library.SDL3Image,
    ]);
    expect(detectLibraries("sdl.TTF_Init()")).toEqual([
      Library.SDL3,
      Library.SDL3Ttf,
    ]);
    expect(detectLibraries("sdl.MIX_OpenAudio(0)")).toEqual([
      Library.SDL3,
      Library.SDL3Mixer,
    ]);
    expect(detectLibraries("video.VVID_Open(path)")).toEqual([
      Library.SDL3,
      Library.VulcaniaVideo,
    ]);
  });

  it("detects each optional library via destructured property", () => {
    expect(detectLibraries("const {IMG_Load:load} = img;")).toEqual([
      Library.SDL3,
      Library.SDL3Image,
    ]);
    expect(detectLibraries("const {a:b,TTF_OpenFont:open,} = ttf;")).toEqual([
      Library.SDL3,
      Library.SDL3Ttf,
    ]);
    expect(detectLibraries("const {MIX_LoadMUS:$m,other:o} = mix;")).toEqual([
      Library.SDL3,
      Library.SDL3Mixer,
    ]);
    expect(detectLibraries("const {VVID_Open:open} = video;")).toEqual([
      Library.SDL3,
      Library.VulcaniaVideo,
    ]);
  });

  it("detects multiple optional libraries in the same bundle", () => {
    const code =
      "IMG_Load:e=>n.IMG_Load(e);a.IMG_Load(1);const {TTF_Init:t}=x;b.MIX_Init(2);";
    expect(detectLibraries(code)).toEqual([
      Library.SDL3,
      Library.SDL3Image,
      Library.SDL3Ttf,
      Library.SDL3Mixer,
    ]);
  });
});
