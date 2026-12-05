import type { TsdownPlugin } from "tsdown";

export interface BundleAppMetadata {
  /** Human readable app name */
  name: string;
  /** App version, e.g. 1.0.0 */
  version: string;
  /** Reverse-DNS identifier, e.g. com.krsbx.vulcania */
  identifier: string;
}

/** Import this id first in the entry so the env is set before the app runs */
export const appMetadataId = "vulcania-app-metadata";

// `\0` marks the id as virtual so other plugins and the resolver leave it be.
const resolvedId = `\0${appMetadataId}`;

/**
 * Bakes the packer's app metadata into the bundle as `VULCANIA_APP_*`
 * environment variables. `@vulcania/app` reads them and passes them to
 * `SDL_SetAppMetadata` before `SDL_Init` (Wayland app_id / X11 WM_CLASS,
 * macOS menu name, audio mixer names). Keep the names in sync with
 * packages/app/src/app.ts.
 */
export function appMetadataPlugin(metadata: BundleAppMetadata): TsdownPlugin {
  const env = {
    VULCANIA_APP_NAME: metadata.name,
    VULCANIA_APP_VERSION: metadata.version,
    VULCANIA_APP_ID: metadata.identifier,
  };

  return {
    name: "app-metadata",
    resolveId(source) {
      return source === appMetadataId ? resolvedId : null;
    },
    load(id) {
      if (id !== resolvedId) return null;

      return Object.entries(env)
        .map(([key, value]) => `process.env.${key} = ${JSON.stringify(value)};`)
        .join("\n");
    },
  };
}
