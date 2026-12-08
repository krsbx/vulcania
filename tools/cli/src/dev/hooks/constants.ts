export const APP_SPECIFIER = "@vulcania/app";

/** URL of the generated `@vulcania/app` module under Node (a URL scheme) */
export const SHIM_URL = "vulcania-dev:app";

/**
 * Plugin namespace of the generated module under Bun. Bun only allows
 * letters, digits, `-` and `_` here, so it can't reuse `SHIM_URL`.
 */
export const BUN_NAMESPACE = "vulcania-dev";

/**
 * Imports that point at a file: relative, absolute, `file:` URLs and `#`
 * subpath imports. Only these can be project files that need a reload;
 * bare package imports always keep their shared, cached copy.
 */
export const PATH_SPECIFIER = /^(\.{1,2}\/|\/|file:|#)/;

/** The only imports the hooks touch: file paths, and `@vulcania/app` */
export const HOOKED_SPECIFIER = /^(\.{1,2}\/|\/|file:|#)|^@vulcania\/app$/;
