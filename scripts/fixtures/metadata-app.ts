/**
 * Pack smoke fixture — packed and run by scripts/pack-smoke.ts to prove the
 * app metadata reaches SDL: packer → bundled VULCANIA_APP_* env →
 * @vulcania/app setAppMetadata → SDL_SetAppMetadata. No window or GPU needed.
 *
 * Prints one line: `METADATA <json>`.
 */
import { setAppMetadata } from "@vulcania/app";
import { sdl } from "@vulcania/bindings";

// No overrides: the values must come from what the packer baked in
setAppMetadata();

// SDL_PROP_APP_METADATA_*_STRING
const read = (key: string): string =>
  sdl.SDL_GetAppMetadataProperty({ name: `SDL.app.metadata.${key}` });

console.log(
  `METADATA ${JSON.stringify({
    name: read("name"),
    version: read("version"),
    identifier: read("identifier"),
  })}`
);
