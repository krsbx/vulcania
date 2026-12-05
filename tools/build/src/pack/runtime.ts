import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** Which runtime we're in — decided once, used by every library loader. */
export type Runtime = "bun" | "node";

export const runtime: Runtime =
  typeof globalThis.Bun !== "undefined" ? "bun" : "node";

export function lazyload<T extends object>(lib: () => T): T {
  let loaded: T | null = null;

  const ensure = (): T => (loaded ??= lib());

  return new Proxy({} as T, {
    get: (_target, prop) => ensure()[prop as keyof T],
    has: (_target, prop) => loaded !== null && prop in loaded,
  });
}

/**
 * Runs a program with an argument array and no shell, so file paths need no
 * quoting (a `$` or quote in a path stays literal).
 */
export const execFileAsync = promisify(execFile);
