# @vulcania/cli

The [vulcania](https://github.com/krsbx/vulcania) CLI: download pre-built SDL3 native libraries, run apps with hot reload, and pack standalone desktop apps for macOS, Windows, and Linux.

## Install

```bash
bun add -D @vulcania/cli
# or
npm install -D @vulcania/cli
```

## Commands

```bash
# Download pre-built SDL3 libraries for your platform
npx vulcania download

# Run your app with hot reload, automatic FFI injection, and live inspector
npx vulcania dev

# Pack a standalone desktop app for macOS, Windows, or Linux
npx vulcania pack
```

## Configuration

Create a `vulcania.config.ts` in your project root using `defineConfig`:

```ts
import { defineConfig } from "@vulcania/cli";

export default defineConfig({
  entry: "src/index.ts",
});
```

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)

## Documentation

See [docs/PACKING.md](https://github.com/krsbx/vulcania/blob/main/docs/PACKING.md) and [docs/HOT-RELOAD.md](https://github.com/krsbx/vulcania/blob/main/docs/HOT-RELOAD.md) in the vulcania repository.

## License

MIT
