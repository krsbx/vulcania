import { sdl, SdlDefines } from "@vulcania/bindings";

let initialized = false;

/**
 * Initialize the SDL audio subsystem once per process (SDL3 subsystems
 * are ref-counted and late-init is legal, so this works standalone, in
 * tests, and inside an App whose SDL_Init only covered VIDEO). Teardown
 * belongs to the process-final SDL_Quit (App.teardown) — the package
 * never quits the subsystem itself.
 */
export function ensureAudioSubsystem(): void {
  if (initialized) return;

  if (!sdl.SDL_InitSubSystem({ flags: SdlDefines.SDL_INIT_AUDIO })) {
    throw new Error(`SDL_InitSubSystem(AUDIO): ${sdl.SDL_GetError()}`);
  }

  initialized = true;
}
