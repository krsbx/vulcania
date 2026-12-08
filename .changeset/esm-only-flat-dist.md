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

Drop CommonJS (`dist/cjs` / `"require"`) builds and flatten `dist/` so ESM `.js` and `.d.ts` outputs live side-by-side. Also copy `inspect.html` into `@vulcania/devtools` `dist/inspect/ui` during build so the inspector UI loads from built packages.
