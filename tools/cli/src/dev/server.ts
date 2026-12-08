import { relative } from "node:path";
import {
  canInstallDevHooks,
  entrySpecifier,
  installDevHooks,
} from "./hooks/index.ts";
import { configureRuntime, getApp, nextRun } from "./runtime/index.ts";
import type { DevServerOptions } from "./types.ts";
import { GraphWatcher } from "./watcher.ts";

/**
 * Hot-reload dev server. Runs the app entry in this process and, on every
 * source change, re-imports it (and every project file it imports) while
 * the App and its window keep running. See ./runtime for how the entry's
 * own `new App()` / `app.run()` are reused, and ./hooks for the reload.
 *
 * Only the files the app actually imports are watched (reported by the
 * hooks on every load), plus the entry and the config: editing any of
 * them reloads, editing anything else doesn't.
 *
 * A broken edit never ends the process: a failed load or a throwing frame
 * keeps the last working version on screen until the next save.
 */
export class DevServer {
  private readonly options: DevServerOptions;
  private version = 0;
  private reloading: Promise<void> | null = null;
  private reloadQueued = false;
  private readonly watcher: GraphWatcher;
  /** Project files reported during the load in progress */
  private loadFiles: Set<string> | null = null;

  public constructor(options: DevServerOptions) {
    this.options = options;
    this.watcher = new GraphWatcher({
      onChange: (files) => this.onChange(files),
    });
  }

  /** Always watched: the entry (even when it fails to load) and the config */
  private get pinnedFiles(): string[] {
    const { entry, configPath } = this.options;

    return configPath ? [entry, configPath] : [entry];
  }

  /** Runs until the app quits. Rejects if the app's loop throws. */
  public async start(): Promise<void> {
    if (!canInstallDevHooks()) {
      throw new Error(
        "[Vulcania CLI] `vulcania dev` needs Node ≥ 22.15 (module.registerHooks) or Bun (Bun.plugin)"
      );
    }

    // Before the first import, or the entry gets the real, unwrapped App
    await installDevHooks((file) => {
      this.loadFiles?.add(file);
      // Right away: an edit during the load itself still counts
      this.watcher.add([file]);
    });

    this.watcher.add(this.pinnedFiles);

    const quit = new Promise<void>((resolve, reject) => {
      configureRuntime({
        onApp: (app) => this.options.onApp?.(app),
        onQuit: (error) => (error ? reject(error) : resolve()),
      });
    });

    await this.load();

    console.log(
      `[Vulcania CLI] Watching ${this.watcher.fileCount} files in ${this.watcher.folderCount} folders for changes`
    );

    try {
      await quit;
    } finally {
      this.watcher.close();
    }
  }

  private onChange(files: string[]): void {
    const { configPath } = this.options;

    if (configPath && files.includes(configPath)) {
      console.warn(
        "[Vulcania CLI] Config changed. Restart `vulcania dev` to apply it (libraries and App options load once)"
      );

      if (files.length === 1) return;
    }

    void this.reload();
  }

  /** One reload at a time; changes during a reload queue exactly one more */
  private async reload(): Promise<void> {
    if (this.reloading) {
      this.reloadQueued = true;
      return;
    }

    do {
      this.reloadQueued = false;
      this.reloading = this.load();
      await this.reloading;
    } while (this.reloadQueued);

    this.reloading = null;
  }

  /**
   * Imports a new generation of the entry. The entry's top-level
   * `await app.run(...)` never settles while the app runs, so the load
   * counts as done once the entry calls `app.run()` (or finishes, for an
   * entry that doesn't run an App).
   */
  private async load(): Promise<void> {
    const version = ++this.version;
    const label = relative(process.cwd(), this.options.entry);
    let settled = false;

    this.loadFiles = new Set();

    const ran = nextRun();
    const imported = import(entrySpecifier(this.options.entry, version));

    // Errors after the load settled: e.g. code after `await app.run()`
    imported.catch((error: unknown) => {
      if (settled) console.error(`[Vulcania CLI] ${label} threw:`, error);
    });

    try {
      await Promise.race([ran, imported]);

      if (!getApp()) {
        console.warn(
          `[Vulcania CLI] ${label} didn't start an App. Hot reload swaps the callback given to \`app.run()\` from @vulcania/app`
        );
      }

      // The load's imports are the app now: files it no longer imports
      // stop triggering reloads. A failed load only ever adds files, so
      // the broken file stays watched until it's fixed.
      this.watcher.replace([...this.pinnedFiles, ...this.loadFiles]);

      console.log(
        `[Vulcania CLI] ${version === 1 ? "Loaded" : "Reloaded"} ${label}`
      );
    } catch (error) {
      console.error(
        `[Vulcania CLI] Failed to load ${label}${version === 1 ? "" : ", keeping the last working version"}:`,
        error
      );
    } finally {
      settled = true;
      this.loadFiles = null;
    }
  }
}
