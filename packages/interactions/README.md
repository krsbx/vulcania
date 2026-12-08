# @vulcania/interactions

Event-fed input dispatchers for [vulcania](https://github.com/krsbx/vulcania): pointer, focus, scroll, and shared hit-testing.

Pure TypeScript with zero FFI dependencies — headless-testable against any laid-out widget tree.

## Install

```bash
bun add @vulcania/interactions
# or
npm install @vulcania/interactions
```

## Exports

- `PointerDispatcher` — hover, press, click, and pointer capture routing
- `FocusDispatcher` — click-to-focus, Tab cycling, and keyboard/character routing
- `ScrollDispatcher`, `measureContent` — wheel routing to scrollable ancestors with momentum coasting
- `hitTest` — shared hit-testing across laid-out widget trees
- Input event types (`PointerInputEvent`, `KeyboardInputEvent`, `WheelInputEvent`) and enums

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See [docs/ARCHITECTURE.md](https://github.com/krsbx/vulcania/blob/main/docs/ARCHITECTURE.md) in the vulcania repository.

## License

MIT
