# @vulcania/build

Build and packaging toolkit for [vulcania](https://github.com/krsbx/vulcania): compiles packages with `tsdown` and packs standalone vulcania desktop apps for macOS (`.app`), Windows, and Linux via Bun `--compile` or Node SEA.

## Install

```bash
bun add -D @vulcania/build
# or
npm install -D @vulcania/build
```

## Exports

- `build` — ESM, CJS, and TypeScript declaration builder used by `@vulcania/*` packages
- `pack` (also available from `@vulcania/build/pack`) — bundles an app, harvests only the referenced SDL dylibs, merges third-party licenses, and outputs platform-native app bundles
- `detectLibraries` — inspects bundled code to determine which SDL libraries are used
- `Architecture`, `Library`, `Platform`, `getHostArchitecture`, `getHostPlatform`, `resolveLibraryFileName`

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See [docs/PACKING.md](https://github.com/krsbx/vulcania/blob/main/docs/PACKING.md) in the vulcania repository.

## License

MIT
