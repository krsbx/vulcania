/**
 * Runtime detection and lazy Proxy helper shared across packages and tools.
 *
 * Not a package: each consumer imports this file by relative path and its
 * build inlines it (JS through tsdown, declarations through `bundleTypes`),
 * matching `tools/shared/enums.ts` and `tools/shared/host.ts`.
 */
export const Runtime = {
  Bun: "bun",
  Node: "node",
} as const;

/** Which JS runtime we're in — decided once, used by every library loader. */
export type Runtime = (typeof Runtime)[keyof typeof Runtime];

export const runtime: Runtime =
  typeof globalThis.Bun !== "undefined" ? Runtime.Bun : Runtime.Node;

/** Defer creating an object until its first property access. */
export function lazyload<T extends object>(lib: () => T): T {
  let loaded: T | null = null;

  const ensure = (): T => (loaded ??= lib());

  return new Proxy({} as T, {
    get: (_target, prop) => ensure()[prop as keyof T],
    has: (_target, prop) => loaded !== null && prop in loaded,
  });
}
