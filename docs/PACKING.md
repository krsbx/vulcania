# Packing — `@vulcania/build`

Status: **landed** (phase 6 Distribution). Package: `tools/build`
(`@vulcania/build`), wrapped by `tools/cli` (`@vulcania/cli`, the
`vulcania` CLI). Extra dependencies: `tsdown` + `@tsdown/exe`
(Node SEA), `resedit` (Windows icon/version patching). This doc covers the
pack side — `pack()` turns a vulcania app into a double-clickable binary per
platform. The same package's `build()` compiles every publishable package
(see `build/`); users compile nothing.

## The pipeline

`pack(options)` runs three stages via `runPackPipeline` (`pack/packer/shared.ts`):

1. **Bundle** (`pack/bundler/`) — tsdown, ESM, minified, no code splitting,
   `target: node26`. A virtual entry module fixes ESM import order (ESM
   evaluates imports in order, so side-effect modules run before the app's
   graph):
   1. app metadata — bakes `VULCANIA_APP_NAME` / `VULCANIA_APP_VERSION` /
      `VULCANIA_APP_ID` into `process.env`; `@vulcania/app` reads them and
      calls `SDL_SetAppMetadata` before `SDL_Init` (Wayland `app_id`, X11
      `WM_CLASS`, macOS menu name, audio mixer names)
   2. `inject.ts` — the dylib path resolution (see below)
   3. the app's entry point

   Plugins: `lazyLoadFfiPlugin` (keeps the runtime split — `bun.ts` /
   `node.ts` backends stay real files, never bundled, so the other runtime's
   ffi import is not hoisted) and `createRequirePlugin`
   (`createRequire(require(esm))` — the one sync backend path). Tree-shaking
   is on explicitly — the harvested-bundle size matters twice (smaller SEA
   payload, fewer false hits in library detection).

2. **SEA** (`pack/sea/`) — wraps `bundle.js` into a standalone executable.
   One backend per runtime, chosen by the runtime running the build:
   - **Bun** — `Bun.build({ compile })`; the compile target is always set
     explicitly (keeps the requested architecture even on same-platform
     builds), and `compile.trim: true` drops the embedded Bun CLI and every
     provably unused runtime API — examples/hello on macOS arm64 goes
     138.6 → 70.7 MB with Bun 1.4.6 (1.4.4 accepts the flag but trims
     less). The JIT always stays, since `bun:ffi` needs it. Trim is
     experimental upstream: an API removed wrongly only fails at run time
     (`ERR_FEATURE_REMOVED`) — the smoke matrix's `--run` step launching
     the packed app is the regression net. Windows icon/version info are
     written by the compiler itself — and only on a Windows host (they use
     Windows APIs); cross-compiling keeps `hideConsole` alone and warns.
   - **Node** — tsdown `exe` (`@tsdown/exe`): downloads (checksum-verified)
     and caches the Node binary per target, so this cross-compiles from any
     host; the downloaded binary is **stripped before the SEA blob is
     injected** (the official binaries carry symbol tables worth ~20 MB);
     embeds the building Node's version; code cache/snapshot stay off (they
     only load on the platform that built them); `execArgv` disables the
     `node:ffi` ExperimentalWarning. The `.exe` is patched afterwards (see
     Windows).

   Two traps both handled here: tsdown always deletes its `exe` outDir, so
   the exe is built in a throwaway temp dir and moved out (`EXDEV` fallback
   copy); on Windows hosts, System32's `tar.exe` is put first in `PATH`
   while tsdown runs (`@tsdown/exe` extracts Node's `.zip` with `tar`, and
   GNU tar in MSYS shells misreads `C:\...` as a remote host).

3. **Platform finishing** — one folder per build:
   `<outputDir>/<name>-<platform>-<arch>` (nodejs naming: `darwin` / `linux`
   / `win`), wiped per run so wiping never touches other files in
   `outputDir`. Binary moved in, **only the libraries the bundle calls** are
   copied (see Harvesting), metadata written.

## The dylib contract (inject.ts ↔ packers)

`inject.ts` resolves every library as
`realpathSync(process.execPath)/<lib dir>/<filename>` and sets
`VULCANIA_SDL3_PATH` (+ `_IMAGE` / `_MIXER` / `_TTF` / `_SHADERCROSS`)
before any binding loads. The bindings read those env vars first, then the
platform candidates (dev fallback).

Filenames come from the per-platform table in `pack/resolver.ts`
(`resolveLibraryFileName` + `resolveRelativeLibraryDir`, with host
detection from `tools/shared/host.ts`), pinned to `version.lock` — macOS
names are the built install names (compat-version suffixed), Linux names are
the SONAME symlinks the release CI re-creates, Windows are bare DLLs. A
dylib bump that changes a compat version **must** update the table; there is
no globbing.

The packers copy libraries to the same relative location:

| Platform      | Location                  |
| ------------- | ------------------------- |
| Windows/Linux | `lib/` next to the binary |
| macOS         | `Contents/Resources/lib`  |

`copyLibraries` refuses to wipe its own source or the output root, and
warns on missing dylibs (the app may still run if SDL finds system copies).

Dev loop: a raw bundle (`bun run bundle.js`) resolves dylibs from
`process.execPath` too — symlink the release dylibs into the Bun/Node
binaries' `lib/` dirs and bundles run unpacked, no pack step.

## Harvesting — only the libraries the app calls

The packer ships SDL3 plus exactly the libraries the bundle references, not
everything in `libraryDir` (`pack/bundler/libraries.ts`). Detection is a
regex over the bundled JS, keyed on the codegen's unambiguous function
prefixes (`IMG_*`, `TTF_*`, `MIX_*`):

1. `WRAPPER` strips the bindings' own re-call wrappers first — generated
   ones re-call their key (`IMG_Load:e=>n.IMG_Load(e.file)`), hand-written
   ones use method syntax (`TTF_X(t){return e.TTF_X(t.font)}`). Without
   this, every bundle would look like it uses every library. The FFI tables
   (`IMG_Load:{arguments:[…]}`) never look like a call, so they need no
   stripping.
2. What remains matching a real call (`.TTF_OpenFont(`) or a destructured
   import (`{IMG_Load:x}`) means the app uses that library. The name pattern
   requires a lowercase letter (`TTF_Init`), so constant objects
   (`TTF_STYLE_BOLD:1`) never match.

Fail-open by design: code that is bundled but never runs still counts, and
computed access (`image[name](…)`) is invisible to the regex — the
`libraries` pack option overrides detection for that case (SDL3 is always
added). SDL_shadercross is never packed: it is a dev-time compiler, and the
capability-flag design covers its absence at runtime.

Safety is structural: the all-lazy bindings only dlopen a library when its
table is first dereferenced, so a library the bundle never mentions can
never fail for absence.

## Library distribution (release assets)

`version.lock` pins the SDL family; `build-sdl-*.yml` builds and publishes
archives per platform **and per architecture**. macOS slices are thinned
from the universal2 build with `lipo`, next to the universal archive (kept
under the plain name, so old downloads keep working); Windows publishes
`SDL3_windows-arm64.zip` (ARM64 DLL, cross-compiled with the VS ARM64
toolset, PE machine field asserted in CI) next to the x64
`SDL3_windows.zip` — no universal equivalent exists, PE files carry a
single machine type; Linux publishes `SDL3_linux-arm64.tar.gz`, built
natively on the `ubuntu-24.04-arm` runner with the same glibc baseline as
the x64 build. Sonames and DLL names are arch-independent, so every
archive unpacks to the same filenames. SDL_shadercross has no arm64
assets on purpose: it links the upstream prebuilt DirectXShaderCompiler
binaries, which are x64-only for Windows and Linux; shader compilation is
an offline dev-time step, so it can run on an x64/mac machine (on macOS,
ARM64 works — the workflow builds DXC from source). Linux libraries are
stripped with `--strip-unneeded`; CI fails the job if the exported symbol
count changes, so stripping can never break a binding.

`setupFfiCopy` / `getLibraryAssetLink` match the `<lib>_<platform>-<arch>`
asset first and fall back to the plain asset where it covers the
architecture (universal2 on macOS, x64 on Linux and Windows); both take
an optional `{ platform, architecture }` target to fetch another target's
libraries.

Every archive carries its `<lib>-THIRD-PARTY-LICENSES.md`, and
`copyLibraries` merges the license files of the **shipped** libraries into
one `THIRD-PARTY-LICENSES.md` in the package (missing files only warn, so
packing from older downloads still works). vulcania itself is MIT; the
prebuilt SDL_mixer is configured without the LGPL codecs, so packed apps
carry no LGPL obligations.

## Per-platform output

### macOS

```
<App>.app/
├── Contents/MacOS/<name>
└── Contents/Resources/<icon>.icns + lib/ + THIRD-PARTY-LICENSES.md
```

`Info.plist` carries the identity: `CFBundleExecutable` must match the
binary file exactly, `CFBundleIconFile` the icon, `LSMinimumSystemVersion`
(default `11.0`), plus Retina support, automatic GPU switching, and the
optional category / copyright. The bundle is signed **last** —
`codesign --force --deep --sign -` (ad-hoc) — so the signature covers the
plist, icon and libraries; use a Developer ID identity for distribution.
Requires a `.icns` icon.

### Windows

```
<name>-win-<arch>/
├── <name>.exe
├── lib/
└── THIRD-PARTY-LICENSES.md
```

- **Bun backend**: icon, version info and subsystem are baked at compile
  time (Windows host only).
- **Node backend**: `resedit` patches the SEA binary — the PE subsystem is
  set to GUI unless `console: true` (debug builds keep the console),
  VERSIONINFO strings are updated by **reusing the string table already in
  the binary** (node.exe ships en-US/Unicode; writing a different language
  adds a second table and Explorer keeps showing Node's strings), and icons
  are replaced.

Requires a `.ico` icon.

### Linux

```
<name>-linux-<arch>/
├── <name>                  SEA binary
├── lib/
├── THIRD-PARTY-LICENSES.md
├── <bundleId>.png|svg      icon (named to match Icon= in the entry)
├── <bundleId>.desktop      launches in place (Exec uses %k)
├── install.sh              per-user install: menu entry + icon
└── uninstall.sh
```

A portable folder, not an AppDir/AppImage: `install.sh` wires the launcher
entry and icon. `name` / `bundleId` are restricted to `[A-Za-z0-9._-]` —
both are baked into filenames and scripts. `desktop-file-validate` gates
the entry in CI. Requires a `.png` or `.svg` icon.

## Metadata & CLI

`AppMetadata`: `name` (machine slug → filenames), `displayName`
(user-facing — Finder/Dock/Explorer), `author`, `description`, `version`,
`bundleId` (required on macOS/Linux, reverse-DNS), `architecture`
(default: native host via `resolveTargetArchitecture`, `x64` for cross
builds). `PackBaseOptions` adds `entryPoint`, `outputDir`, `libraryDir`,
and `libraries` (optional `Library[]` override for library detection — SDL3
is always added). Per-platform extras: `icon` is required everywhere;
Windows adds `companyName` / `copyright` / `fileDescription` / `console`,
macOS adds `category` / `minimumSystemVersion`, Linux adds `categories` /
`genericName`.

`@vulcania/cli` (`vulcania`) wraps this flow around a `vulcania.config.*`
file (`defineConfig`):

- `vulcania download` (`-o/--out`, `-p/--platform`, `-a/--arch`, `-c/--config`)
  — fetches prebuilt FFI libraries via `setupFfiCopy` into `<library>/<platform>-<arch>/`.
- `vulcania pack` (`-o/--out`, `-c/--config`) — calls `pack()` for each
  configured platform.

## Size

Measured on examples/hello, macOS arm64, Bun 1.4.6:

| Lever                                           | Effect                       |
| ----------------------------------------------- | ---------------------------- |
| Before (universal dylibs, everything shipped)   | 138.6 MB binary, 166 MB .app |
| `compile.trim: true` (drop unused runtime APIs) | 138.6 → 70.7 MB binary       |
| Per-arch dylibs (`lipo`-thinned) + harvesting   | 34.4 → ~5 MB shipped         |
| **Result**                                      | **~70 MB .app**              |

The Node backend strips the downloaded binary before injection (node ≈
100 MB for the same app). Downloaded archives compress to roughly half
again (the binary gzips 132 → 63 MB). The floor is the JS runtime itself:
`console.log(1)` compiles to 132 MB untrimmed Bun — everything above that
is ours to remove, and the levers above remove it.

## Verification

`pack.yml` — manual-dispatch workflow, matrix macOS / Windows / Ubuntu /
Windows-ARM64 / Linux-ARM64 (the native `windows-11-arm` /
`ubuntu-24.04-arm` runners; Bun ships native builds for both; they need
the `SDL3_*-arm64` release assets, so dispatch "Build SDL family" first)
× Bun / Node (fail-fast off so one platform never hides the others):

- packs `examples/dashboard.ts` with `scripts/pack-smoke.ts` through the
  **built** `@vulcania/build` (not source), libraries from
  `bun run examples/download.ts`
- checks the package layout and every metadata field against the `pack()`
  options (Windows version info is read through PowerShell, as Explorer
  shows it)
- `--run` launches the packed binary with `--selftest`, and additionally
  packs `scripts/fixtures/metadata-app.ts` to assert the
  `VULCANIA_APP_*` env vars reach `SDL_SetAppMetadata` at runtime; Linux is
  wrapped in `xvfb-run`. This launch is also the net under Bun's
  experimental `trim` — a wrongly trimmed API surfaces as
  `ERR_FEATURE_REMOVED` only at run time
- uploads the package as an artifact to try by hand

Not checkable on CI — try the uploaded artifact on a real desktop: macOS
Finder Get Info + the About panel; Windows Explorer Properties + taskbar
icon + no console window; Linux `install.sh` launcher grouping (X11
`xprop WM_CLASS`, Wayland `app_id`).

Status: all green (run 47512802274, 3 platforms × 2 backends).
