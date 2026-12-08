---
"@vulcania/animation": minor
"@vulcania/app": minor
"@vulcania/audio": minor
"@vulcania/bindings": minor
"@vulcania/build": minor
"@vulcania/cli": minor
"@vulcania/core": minor
"@vulcania/devtools": minor
"@vulcania/fonts": minor
"@vulcania/gpu": minor
"@vulcania/interactions": minor
"@vulcania/layout": minor
"@vulcania/paint": minor
"@vulcania/tessellation": minor
"@vulcania/widgets": minor
"vulcania": minor
---

- Drop CommonJS (`dist/cjs` / `"require"`) builds and flatten `dist/` so ESM `.js` and `.d.ts` outputs live side-by-side.
- Copy `inspect.html` into `@vulcania/devtools` `dist/inspect/ui` during build so the inspector UI loads from built packages.
- Add Windows and Linux ARM64 support (`@vulcania/build`, `@vulcania/cli`, `@vulcania/devtools`, `vulcania`): release archives gain `SDL3_windows-arm64.zip` and `SDL3_linux-arm64.tar.gz`; `setupFfiCopy` and `vulcania download` resolve them for arm64 targets, `vulcania pack` targets the host arch on ARM64 hosts, and `vulcania.config.ts` gains `architecture.linux` / `architecture.windows` overrides (SDL_shadercross stays x64/macOS only).
