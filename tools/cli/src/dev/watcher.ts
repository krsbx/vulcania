import { type FSWatcher, watch } from "node:fs";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";

/** Changes to anything else (assets, editor swap files) don't reload */
const SOURCE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
]);

const IGNORED_SEGMENTS = new Set(["node_modules", ".git"]);

function isWithin(parent: string, child: string): boolean {
  const rel = relative(parent, child);

  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/** Whether a change to `file` (absolute) should be ignored */
export function isIgnored(
  file: string,
  root: string,
  ignore: readonly string[] = []
): boolean {
  if (!SOURCE_EXTENSIONS.has(extname(file))) return true;

  if (
    relative(root, file)
      .split(sep)
      .some((s) => IGNORED_SEGMENTS.has(s))
  ) {
    return true;
  }

  return ignore.some((dir) => isWithin(dir, file));
}

export interface WatchOptions {
  root: string;
  ignore?: readonly string[];
  /** Quiet period before `onChange` fires; collapses an editor's burst of events */
  debounceMs?: number;
  /** Changed files (absolute), or empty when the platform gave no file names */
  onChange(files: string[]): void;
}

export interface Watcher {
  close(): void;
}

export function watchProject(options: WatchOptions): Watcher {
  const { root, ignore = [], debounceMs = 120, onChange } = options;
  const changed = new Set<string>();
  let timer: NodeJS.Timeout | null = null;
  let unnamed = false;

  const flush = (): void => {
    timer = null;
    const files = [...changed];
    changed.clear();

    if (files.length > 0 || unnamed) onChange(files);

    unnamed = false;
  };

  const watcher: FSWatcher = watch(
    root,
    { recursive: true },
    (_event, filename) => {
      if (filename) {
        const file = resolve(root, filename);

        if (isIgnored(file, root, ignore)) return;

        changed.add(file);
      } else {
        unnamed = true;
      }

      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, debounceMs);
    }
  );

  watcher.on("error", (error) => {
    console.error("[Vulcania CLI] File watcher failed:", error);
  });

  return {
    close(): void {
      if (timer) clearTimeout(timer);
      watcher.close();
    },
  };
}
