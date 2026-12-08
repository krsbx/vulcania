# @vulcania/widgets

Widget library for [vulcania](https://github.com/krsbx/vulcania): built-in widget factories, reconciler, co-located widget painters, custom widget helpers, and a headless test harness.

## Install

```bash
bun add @vulcania/widgets
# or
npm install @vulcania/widgets
```

## Overview

- **Reconciler & extensibility**: `Reconciler`, `createWidget`
- **Layout & display widgets**: `Flex`, `Label`, `Image`, `List`, `Meter`, `Canvas`, `Custom`
- **Interactive widgets**: `Button`, `Checkbox`, `Switch`, `Slider`, `RangeSlider`, `CircularSlider`, `TextInput`, `TextArea`, `ScrollView`, and more
- **Contracts**: re-exports `@vulcania/core` types, enums, and `StateStore`
- **Headless testing**: widget test harness for verifying layout, state, and interaction behavior without opening an SDL window

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See the [vulcania repository](https://github.com/krsbx/vulcania) and [architecture docs](https://github.com/krsbx/vulcania/blob/main/docs/ARCHITECTURE.md).

## License

MIT
