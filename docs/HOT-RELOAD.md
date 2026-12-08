# Hot reload — `vulcania dev`

Status: **landed**. Home: `tools/cli` (`@vulcania/cli`), the `vulcania dev`
command, under `src/dev/`. Runs on Node ≥ 22.15 (`module.registerHooks`)
and on Bun (`Bun.plugin`). The mechanism comes from flying-pan's dev server
(watch the files, re-import the entry, swap the frame callback into the
running loop), mapped onto vulcania's retained model, where a swap is a
reconciliation rather than a repaint.

## Purpose

The dev loop: run the app once, edit any file it imports, see the change
without losing the process. **Our own mechanism**, neither of the runtime
built-ins:

- `bun --hot` re-executes the changed module, so the entry's top-level
  `new App()` runs again: two SDL apps in one process.
- `node --watch` restarts the process: SDL state, the window and every
  widget's state are gone.

On a swap, the reconciler diffs the old tree against the new one by
`stableId`, so **uncontrolled state survives the edit**: scroll offsets,
text being edited, checked boxes and slider handles live in the window's
StateStore, not in the module being replaced.

## Usage

```sh
vulcania dev                 # entry from vulcania.config.*
vulcania dev -e src/app.ts   # entry from the flag (relative to the cwd)
vulcania dev -i -p 6060      # with the devtools inspector
```

Reads `entry`, `library` and `inspect` from the config. Config paths are
relative to the config file. The flags: `--entry/-e`, `--inspect/-i`,
`--port/-p`, `--frameIntervalMs`, `--treeIntervalMs`, `--config/-c`; each
overrides the config.

## The entry contract

**There isn't a dev-only contract.** The entry is the same file
`vulcania pack` bundles, written as a normal app:

```ts
import { App } from "@vulcania/app";
import { buildDashboard } from "./dashboard.ts";

const app = new App({ title: "Dashboard", width: 800, height: 600 });

await app.run((a) => {
  a.root.widget = buildDashboard(a); // the frame callback
});

console.log("bye"); // runs once, when the app quits
```

In dev, `new App()` and `app.run()` are intercepted (see The runtime) so
that every reload re-runs this file without opening a second window.

## How it works

```
vulcania dev
  ├─ loadConfig(), check entry + library
  ├─ injectVulcania()            VULCANIA_SDL3_PATH etc. → <library>/<platform>-<arch>/
  ├─ import the dev runtime      only now: the bindings dlopen on import
  └─ DevServer.start()
       ├─ install module hooks   Node: registerHooks · Bun: Bun.plugin
       ├─ watch entry + config
       ├─ load v1                import entry.ts?v=1
       └─ on a change to any imported file → load vN+1
```

Order matters at startup: the SDL bindings `dlopen` when their module is
evaluated and read the library path from the env vars, so nothing that
touches `@vulcania/app` is imported before `injectVulcania` runs.

### The module hooks (`src/dev/hooks/`)

Node caches modules by URL. The hooks use that twice.

**1. Deep reload.** The server imports the entry as `entry.ts?v=N`. Every
project file imported from it gets the same `?v=N`, so each load is a fresh
copy of the whole project, not just the entry:

```
import entry.ts?v=3
  ├─ "./label.ts"        → label.ts?v=3          fresh
  │    └─ "./util.ts"    → util.ts?v=3           fresh
  ├─ "@vulcania/app"     → unchanged URL          cached, shared
  └─ "node:fs"           → built-in
```

Only imports by path get a version (`./`, `../`, `/`, `file:`, `#`).
Package imports and anything inside `node_modules` keep their normal URL,
so `@vulcania/app` and SDL load exactly once.

**2. The `App` swap.** `import … from "@vulcania/app"` is redirected to a
generated module:

```js
import { wrapApp } from "<cli>/dev/runtime/index.js";
import { App as RealApp } from "<the real @vulcania/app>";

export * from "<the real @vulcania/app>";
export const App = wrapApp(RealApp);
```

A local export takes precedence over the same name from `export *`, so
everything else passes through unchanged. The real package is resolved from
the importer, so the project's own copy is used. Nothing in `@vulcania/app`
is modified.

**Node vs Bun.** Both implement the same two hooks (`installer/node.ts`,
`installer/bun.ts`); `installer/index.ts` imports only the current
runtime's backend. Two differences:

|                           | Node                             | Bun                                                                                                                                                                        |
| ------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How a child gets `?v=N`   | read from the parent's URL       | Bun passes `onResolve` the importer without its query, so: the version comes from the entry import, and a set of versioned paths decides which importers are project files |
| How the entry is imported | `file:` URL + `?v=N`             | plain path + `?v=N`: Bun drops the query from a `file:` URL, which would hit the cached entry every time                                                                   |
| Generated module          | URL `vulcania-dev:app`           | plugin namespace `vulcania-dev` (Bun only allows letters, digits, `-`, `_`)                                                                                                |
| Narrowing                 | early return in the resolve hook | `onResolve` filter, checked natively                                                                                                                                       |

`node:module` is imported as a namespace in shared code: a named
`registerHooks` import is a link-time SyntaxError under Bun.

### The runtime (`src/dev/runtime/`)

`wrapApp(App)` is a `Proxy` around the real class, sharing one state object
(`RUNTIME_STATE`) with the server. Runtime-agnostic.

- **`new App(options)`**: the first call creates the real App (window,
  SDL) and calls `onApp(app)`, where `vulcania dev` starts the inspector.
  Every later call returns that same instance; its options only apply at
  startup.
- **`app.run(frameBody)`**: the first call starts the real loop, which
  calls a wrapper around the _current_ frame body. Every later call just
  replaces the current frame body; the loop never restarts.
- **`await app.run()`** only settles for the latest load, when the app
  quits. Older loads stay suspended on that line, so code after it runs
  exactly once, from the newest version of the entry.

### Loading

`DevServer.load()` imports `entry.ts?v=N`. The entry never finishes
evaluating while the app runs (it's suspended at `await app.run()`), so a
load counts as done on whichever comes first:

- the new copy calls `app.run()`: success, the new frame body is live;
- the import rejects (syntax error, top-level throw): logged, and the
  previous frame body keeps running;
- the import finishes without `app.run()`: a warning that the entry didn't
  start an App.

One load runs at a time; changes during a load queue exactly one more.

### Watching (`src/dev/watcher.ts`)

**Only the app's import graph is watched**: every file the hooks give a
`?v=N` (reported through `onFile`), plus the entry and the config.

- Each folder holding a watched file gets one non-recursive `fs.watch`,
  and its events are filtered to the watched files. Watching the folder
  rather than the file survives editors that save by writing a temp file
  and renaming it over the original.
- After a **successful** load, the watch list becomes exactly that load's
  files: an import that's removed stops triggering reloads.
- A **failed** load only adds files, so a broken file stays watched until
  it's fixed.
- 120 ms debounce: an editor's burst of events becomes one reload.
- Editing the config prints "restart `vulcania dev`" instead of reloading:
  the library paths and App options are fixed at startup.

So files anywhere are covered, including ones imported from outside the
config's and the entry's folders, and editing a file the app doesn't
import never reloads it.

## When an edit breaks

The core promise: **a broken edit never ends the process.**

| What breaks                                   | What happens                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Syntax error, missing import, top-level throw | `Failed to load …, keeping the last working version`; the window keeps the previous version |
| The new frame body throws                     | logged once; the loop switches back to the last frame body that completed a frame           |
| The very first load fails                     | logged; still watching, so fix and save                                                     |
| The loop itself crashes                       | `vulcania dev` exits with code 1                                                            |

## Quitting

Closing the root window (or Escape) ends the loop: the latest load's code
after `await app.run()` runs, the watchers and the inspector close, and the
process exits. A 1 s `unref`'d fallback timer forces the exit if a timer
left behind by a replaced load would keep it alive.

## Inspector

`vulcania dev -i` (or `inspect` in the config) starts the devtools
inspector on the App as soon as the entry creates it, and closes it on
exit. Edit → hot swap → click the widget in the inspector to see why it
looks wrong, all in one process.

Don't call `inspect(app)` at the top level of the entry in dev: it runs
again on every reload and fails because the port is taken.

Known issue: `@vulcania/devtools`'s build doesn't copy
`src/inspect/ui/inspect.html` into `dist`, so the inspector page answers
HTTP 500 when the package runs from its build output.

## Limitations

- **Top-level side effects re-run on every reload**: a `setInterval`, an
  extra `app.createWindow()` or an `inspect()` at the top of the entry.
- **App options and config changes need a restart.**
- **Memory grows a little with every reload**: ESM has no unload, so old
  copies of the project's modules are never freed.
- **Files read with `fs`** (fonts, images, `readFileSync` data) aren't
  imports, so editing them doesn't reload.
- **Only `App`-based entries hot-reload.** A raw-bindings script with its
  own blocking loop (like `examples/hello.ts`) runs, but never yields to
  the watcher.
- **Only the exact `"@vulcania/app"` import is swapped.** Fine today (one
  `"."` export, no default export); a future subpath exporting `App`, or a
  default export, would need the hooks to handle it. CommonJS
  `require("@vulcania/app")` isn't covered.
- Node prints an FFI `ExperimentalWarning` at startup.

## Files

| File                              | Job                                                                |
| --------------------------------- | ------------------------------------------------------------------ |
| `src/bin/dev.ts`                  | Flags and config, library env vars, inspector, shutdown            |
| `src/dev/server.ts`               | `DevServer`: loads, one at a time, watch list                      |
| `src/dev/watcher.ts`              | `GraphWatcher`: per-folder watches filtered to the graph, debounce |
| `src/dev/hooks/installer/node.ts` | `registerHooks` backend                                            |
| `src/dev/hooks/installer/bun.ts`  | `Bun.plugin` backend                                               |
| `src/dev/hooks/utils.ts`          | `entrySpecifier`, `canInstallDevHooks`, generated module source    |
| `src/dev/runtime/`                | `wrapApp`, frame-body swap, frame fallback, shared state           |
| `src/dev/inject.ts`               | Library env vars from the config                                   |

## Testing

- **Headless** (`tools/cli/test/watcher.test.ts`): `GraphWatcher` on a
  real temp folder: in-place writes, temp-file-and-rename saves, files
  outside the graph ignored, debounce, `replace` dropping files and
  folders.
- **The dev loop itself** is verified by running it, on Node and Bun:
  - edit a file imported from outside the config's and the entry's
    folders → reloads;
  - edit a file next to the entry that isn't imported → no reload;
  - add an import, then edit the new file → picked up;
  - remove an import, then edit that file → no reload;
  - syntax error in an imported file → keeps running; fix it → reloads;
  - quit → code after `await app.run()` runs, exit code 0.
