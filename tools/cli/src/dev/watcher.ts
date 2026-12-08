import { type FSWatcher, watch } from "node:fs";
import { dirname, join } from "node:path";

export interface GraphWatcherOptions {
  /** Quiet period before `onChange` fires; collapses an editor's burst of events */
  debounceMs?: number;
  /**
   * Changed files (absolute), or empty when the platform reported a change
   * without a file name
   */
  onChange(files: string[]): void;
}

/**
 * Watches an explicit set of files: the app's import graph, as reported by
 * the module hooks, plus the entry and the config.
 *
 * Each folder holding a watched file gets one non-recursive watch, and its
 * events are filtered to the watched files. Watching the folder rather
 * than the file itself survives editors that save by writing a temp file
 * and renaming it over the original (a new file, so a watch on the old
 * one would go quiet). Other files in those folders never trigger a
 * reload, and nothing outside the graph is watched at all.
 */
export class GraphWatcher {
  private readonly options: GraphWatcherOptions;
  private readonly files = new Set<string>();
  private readonly folders = new Map<string, FSWatcher>();
  private readonly changed = new Set<string>();
  private unnamed = false;
  private timer: NodeJS.Timeout | null = null;

  public constructor(options: GraphWatcherOptions) {
    this.options = options;
  }

  /** Number of files being watched */
  public get fileCount(): number {
    return this.files.size;
  }

  /** Number of folders being watched */
  public get folderCount(): number {
    return this.folders.size;
  }

  /** Starts watching `files`, on top of the ones already watched */
  public add(files: Iterable<string>): void {
    for (const file of files) {
      this.files.add(file);
      this.watchFolder(dirname(file));
    }
  }

  /**
   * Watches exactly `files` from now on. Files no longer listed stop
   * triggering reloads, and folders left without any are unwatched.
   */
  public replace(files: Iterable<string>): void {
    this.files.clear();
    this.add(files);

    const needed = new Set([...this.files].map((file) => dirname(file)));

    for (const [folder, watcher] of this.folders) {
      if (needed.has(folder)) continue;

      watcher.close();
      this.folders.delete(folder);
    }
  }

  public close(): void {
    if (this.timer) clearTimeout(this.timer);

    for (const watcher of this.folders.values()) watcher.close();

    this.folders.clear();
  }

  private watchFolder(folder: string): void {
    if (this.folders.has(folder)) return;

    let watcher: FSWatcher;

    try {
      watcher = watch(folder, (_event, name) => this.onEvent(folder, name));
    } catch (error) {
      console.error(`[Vulcania CLI] Can't watch ${folder}:`, error);
      return;
    }

    watcher.on("error", (error) => {
      // e.g. the folder was deleted; it's watched again if a later load
      // imports a file from it
      console.error(`[Vulcania CLI] Stopped watching ${folder}:`, error);
      watcher.close();
      this.folders.delete(folder);
    });

    this.folders.set(folder, watcher);
  }

  private onEvent(folder: string, name: string | null): void {
    if (name) {
      const file = join(folder, name);

      if (!this.files.has(file)) return;

      this.changed.add(file);
    } else {
      this.unnamed = true;
    }

    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), this.options.debounceMs ?? 120);
  }

  private flush(): void {
    this.timer = null;

    const files = [...this.changed];
    const unnamed = this.unnamed;

    this.changed.clear();
    this.unnamed = false;

    if (files.length > 0 || unnamed) this.options.onChange(files);
  }
}
