import { Library } from "../enums.ts";

/**
 * Function prefix of each optional library. SDL3 always ships (every app
 * needs a window); SDL_shadercross never does (a dev-time shader compiler).
 */
const LIBRARY_PREFIX: Partial<Record<Library, string>> = {
  [Library.SDL3Image]: "IMG_",
  [Library.SDL3Ttf]: "TTF_",
  [Library.SDL3Mixer]: "MIX_",
  [Library.VulcaniaVideo]: "vvid_",
};

/**
 * The bindings' own wrappers, present in every bundle whatever the app uses:
 * generated ones re-call their key (`IMG_Load:e=>n.IMG_Load(e.file)`, or
 * `X:e=>Rn(n.X(e.font))` for string returns) and hand-written ones use
 * method syntax (`TTF_X(t){return e.TTF_X(t.font)}`). The FFI tables
 * (`IMG_Load:{arguments:[…]}`) never look like a call, so they need no
 * stripping.
 */
const WRAPPER =
  /\b([A-Za-z]{3,4}_\w+)(?::(?:\([^()]*\)|[\w$]+)=>|\([^()]*\)\{return\s?)[^,;{}]{0,60}?\.\1\(/g;

/**
 * Libraries a minified bundle actually calls into, found by regex: with the
 * bindings' wrappers stripped, any remaining `.IMG_*(` call — or a
 * destructured `{IMG_Load:x}` — means the app uses SDL3_image, and so on.
 *
 * Errs on the side of shipping: code that is bundled but never runs still
 * counts. Computed access (`image[name](…)`) is invisible to it; list the
 * library in the pack `libraries` option for that.
 */
export function detectLibraries(code: string): Library[] {
  const calls = code.replace(WRAPPER, "");
  const libraries: Library[] = [Library.SDL3];

  for (const [library, prefix] of Object.entries(LIBRARY_PREFIX)) {
    // Function names have a lowercase letter (`TTF_Init`); constants
    // (`TTF_STYLE_BOLD:1`) don't, so constant objects never match
    const name = `${prefix}\\w*[a-z]\\w*`;
    const call = new RegExp(`\\.${name}\\(`);
    const destructure = new RegExp(`[{,]${name}:[A-Za-z_$][\\w$]*[,}]`);

    if (call.test(calls) || destructure.test(calls)) {
      libraries.push(library as Library);
    }
  }

  return libraries;
}
