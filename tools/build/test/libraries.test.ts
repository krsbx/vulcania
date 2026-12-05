import { describe, expect, test } from "bun:test";
import { detectLibraries } from "../src/pack/bundler/libraries.ts";

// Shapes copied from real minified bundles (examples/*.ts)
const TABLES =
  "IMG_LoadTexture:{arguments:[`pointer`,`string`],return:`pointer`}," +
  "TTF_Init:{arguments:[],return:`bool`},MIX_Init:{arguments:[],return:`bool`}";
const WRAPPERS =
  "IMG_LoadTexture:e=>n.IMG_LoadTexture(e.renderer,e.file)," +
  "TTF_Init:()=>n.TTF_Init(),TTF_GetFontFamilyName:e=>Rn(n.TTF_GetFontFamilyName(e.font))," +
  "MIX_Init:()=>n.MIX_Init()," +
  "function At(e){return{TTF_RenderText_Blended(t){return e.TTF_RenderText_Blended(t.font,t.text,t.length??0,t.color)}}}";
const CONSTANTS = "{TTF_STYLE_BOLD:1,MIX_INIT_FLAC:2,IMG_INIT_PNG:Bt}";
const BASE = TABLES + WRAPPERS + CONSTANTS;

describe("detectLibraries", () => {
  test("only SDL3 when the app calls nothing else", () => {
    expect(detectLibraries(BASE)).toEqual(["SDL3"]);
  });

  test("finds real calls", () => {
    expect(
      detectLibraries(
        BASE +
          "if(!jn.TTF_Init())throw Error();const p=Ln.IMG_LoadTexture({file:a});"
      )
    ).toEqual(["SDL3", "SDL3_image", "SDL3_ttf"]);
  });

  test("finds destructured functions", () => {
    expect(detectLibraries(BASE + "const{MIX_PlayAudio:q}=x;q()")).toEqual([
      "SDL3",
      "SDL3_mixer",
    ]);
  });
});
