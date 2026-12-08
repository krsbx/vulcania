# @vulcania/core

Shared contracts for [vulcania](https://github.com/krsbx/vulcania): reconcilable widget payloads, `StateStore`, design tokens, input enums, and `InteractionStates`.

Pure TypeScript with zero FFI dependencies (depends only on `@vulcania/layout`). `@vulcania/interactions`, `@vulcania/paint`, and `@vulcania/widgets` all build on these contracts.

## Install

```bash
bun add @vulcania/core
# or
npm install @vulcania/core
```

## Overview

- Widget tree and interaction payload types
- Keycode, mouse, and input enums
- `StateStore` for retained widget state across frames
- Design tokens and `InteractionStates` records

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See [docs/ARCHITECTURE.md](https://github.com/krsbx/vulcania/blob/main/docs/ARCHITECTURE.md) in the vulcania repository.

## License

MIT
