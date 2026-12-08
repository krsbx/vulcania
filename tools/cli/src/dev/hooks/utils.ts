import { registerHooks } from "node:module";

/** The `?v=` load generation of a module URL, if it has one */
export function versionOf(url: string | undefined): string | null {
  if (!url?.startsWith("file:")) return null;

  return new URL(url).searchParams.get("v");
}

/**
 * Package imports (`@vulcania/app`, `lodash`) stay shared between loads.
 * Paths and `#` subpath imports point at the project's own files.
 */
export function isBareSpecifier(specifier: string): boolean {
  return !/^(\.{1,2}\/|\/|file:|#)/.test(specifier);
}

/** Whether `module.registerHooks` exists (Node ≥ 22.15; not Bun) */
export function canInstallDevHooks(): boolean {
  return typeof registerHooks === "function";
}
