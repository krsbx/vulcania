# Third-party licenses

vulcania itself is MIT licensed (see [LICENSE](LICENSE)). This file covers
the third-party code vulcania **redistributes**: the prebuilt SDL libraries
published as vulcania releases and shipped inside apps packed with
`@vulcania/build`.

## Prebuilt SDL libraries

Each library is built with its codecs and font engines compiled in
("vendored"), so one library file contains several projects. The full
licence texts live in [`licenses/`](licenses), one file per library. CI
copies the matching file into every release archive.

| Library    | Its own license | Compiled in                                                                                                           | Full texts                                                |
| ---------- | --------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| SDL3       | Zlib            | HIDAPI (BSD-3-Clause option), yuv2rgb (BSD-3-Clause)                                                                  | [SDL3](licenses/SDL3-THIRD-PARTY-LICENSES.md)             |
| SDL3_image | Zlib            | libaom, dav1d, libavif, libpng, libtiff (not on macOS), libwebp, zlib, stb_image, NanoSVG, QOI, TinyJPEG              | [SDL3_image](licenses/SDL3_image-THIRD-PARTY-LICENSES.md) |
| SDL3_ttf   | Zlib            | FreeType (FreeType License), HarfBuzz, plutosvg, plutovg                                                              | [SDL3_ttf](licenses/SDL3_ttf-THIRD-PARTY-LICENSES.md)     |
| SDL3_mixer | Zlib            | libFLAC, libogg, libvorbis, Opus, opusfile, WavPack, libxmp, dr_flac, dr_mp3, stb_vorbis, TiMidity (Artistic License) | [SDL3_mixer](licenses/SDL3_mixer-THIRD-PARTY-LICENSES.md) |

Everything compiled in is under a permissive licence (BSD, MIT, Zlib,
libpng, libtiff, FreeType, Artistic) or public domain. Most of these require
their notice to accompany binary copies, which is why the files exist.

**No LGPL code is shipped.** SDL_mixer can also compile in mpg123 and
libgme (both LGPL-2.1); vulcania builds it with `SDLMIXER_MP3_MPG123=OFF`
and `SDLMIXER_GME=OFF`, and CI fails if either gets built. MP3 is decoded by
dr_mp3 instead; the retro console music formats libgme reads (NSF, SPC, …)
aren't available.

SDL_shadercross is a dev-time shader compiler, never shipped in apps; its
CLI archive carries its own `share/licenses/`.

## Packed apps

`vulcania pack` ships only the SDL libraries an app calls, and merges their
`licenses/` files into one `THIRD-PARTY-LICENSES.md` in the package
(`Contents/Resources/` on macOS, next to the executable on Linux and
Windows). Keep that file with the app when you distribute it.

A packed app also embeds a JavaScript runtime, Bun or Node.js, which carry
their own licences and bundled dependencies. vulcania doesn't collect
those; check [Bun's](https://bun.com/docs/project/license) and
[Node.js's](https://github.com/nodejs/node/blob/main/LICENSE) licence pages
for what to include with your app.

## Updating

The files in `licenses/` match the pins in `version.lock`. When bumping a
library, check its `external/` submodules and in-tree third-party code
against the table above, and update the matching file: new or removed
components, and each component's current licence text.
