# @vulcania/devtools

Developer tools for [vulcania](https://github.com/krsbx/vulcania): pre-built SDL3 FFI library download/unpack helpers and the live widget tree inspector.

## Install

```bash
bun add -D @vulcania/devtools
# or
npm install -D @vulcania/devtools
```

## Exports

### Live Inspector
- `inspect(app, options)` — starts an HTTP + SSE live inspector showing the widget tree, node details, selection highlights, and frame graph
- `snapshotWindow`, `nodeDetail` — programmatic tree and node inspection helpers

### FFI Library Setup
- `setupFfiCopy` — fetches and unpacks matching pre-built SDL3 release archives for a target platform/architecture
- `getReleases`, `getLibraryAssetLink`, `resolveAssetSuffixes`, `downloadFile`, `unpack`

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See [docs/PACKING.md](https://github.com/krsbx/vulcania/blob/main/docs/PACKING.md) in the vulcania repository.

## License

MIT
