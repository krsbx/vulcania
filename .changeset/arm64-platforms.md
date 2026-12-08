---
"@vulcania/build": minor
"@vulcania/cli": minor
"@vulcania/devtools": minor
"vulcania": minor
---

Windows and Linux ARM64 support. The release archives gain
`SDL3_windows-arm64.zip` and `SDL3_linux-arm64.tar.gz`; `setupFfiCopy` and
`vulcania download` resolve them for arm64 targets, `vulcania pack` targets
the host arch on ARM64 hosts, and `vulcania.config.ts` gained
`architecture.linux` / `architecture.windows` overrides. SDL_shadercross
stays x64/macOS only — upstream's prebuilt DXC has no arm64 Windows/Linux
builds.
