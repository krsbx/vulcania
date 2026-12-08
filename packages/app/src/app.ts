/**
 * App — the multi-window application shell, ported from flying-pan's
 * App/WindowManager. Owns SDL init, the window registry, event decode
 * + window routing, and the run loop: per frame the app body assigns
 * each window's widget, then every window reconciles → lays out →
 * dispatches → paints (SDL has no GL context switch, so all windows
 * render every frame, unlike flying-pan's active-window-only pass).
 */
import { sdl, SdlDefines } from "@vulcania/bindings";
import { type FontDescriptor, FontManager } from "@vulcania/fonts";
import { setTimeout } from "node:timers/promises";
import { type DecodedEvents, EventDecoder } from "./events.ts";
import { AppWindow, type AppWindowOptions, type RGBA } from "./window.ts";

const FRAME_MS = 16; // ~60fps frame limiter
const EMPTY_EVENTS: never[] = [];

function eventsForWindow<T extends { windowId: number }>(
  list: T[],
  windowId: number
): T[] {
  return list.length === 0
    ? EMPTY_EVENTS
    : list.filter((e) => e.windowId === windowId);
}

/** SDL_WINDOW_HIGH_PIXEL_DENSITY — SDL_video.h:210 (a #define, not in the
 *  generated SdlDefines; same story as the audio default-device id). */
const WINDOW_HIGH_PIXEL_DENSITY = 0x2000;

export interface AppOptions {
  title: string;
  width: number;
  height: number;
  /** Root window frame clear color. */
  backgroundColor?: RGBA;
  /**
   * Named fonts for every window — "default" is the font widgets
   * render in unless they name another. Unspecified → built-in
   * fallback font.
   */
  fonts?: Record<string, FontDescriptor>;
  /** Esc closes the app. Default true (the examples' behavior). */
  quitOnEscape?: boolean;
  /**
   * Devtools seam — runs after every window painted and the teardown
   * queue flushed, before the frame delay: the frame is complete and
   * consistent for samplers (the inspector reads renderer stats here).
   */
  onFrameEnd?: (app: App) => void;
  /**
   * App identity handed to `SDL_SetAppMetadata` before `SDL_Init` (Wayland
   * app_id / X11 WM_CLASS, macOS menu name, audio mixer names). Packed apps
   * get these from the packer automatically; set them to override.
   */
  metadata?: AppMetadata;
}

export interface AppMetadata {
  /** Human readable name. Default: packer display name, then `title`. */
  name?: string;
  /** App version, e.g. "1.0.0". */
  version?: string;
  /**
   * Reverse-DNS identifier, e.g. "com.krsbx.vulcania". On Linux it must
   * match the installed `.desktop` file name for the taskbar icon.
   */
  identifier?: string;
}

// Set by the packer (tools/build/src/plugins/metadata.ts) — keep in sync.
const METADATA_ENV = {
  name: "VULCANIA_APP_NAME",
  version: "VULCANIA_APP_VERSION",
  identifier: "VULCANIA_APP_ID",
} as const;

/**
 * Hands the app's identity to `SDL_SetAppMetadata` (Wayland app_id / X11
 * WM_CLASS, macOS menu name, audio mixer names). Call before `SDL_Init`;
 * `App` does this itself. Each value comes from `metadata`, then the packer's
 * `VULCANIA_APP_*` variables; the name falls back to `fallbackName`.
 */
export function setAppMetadata(
  metadata?: AppMetadata,
  fallbackName?: string
): void {
  const env = process.env;

  const ok = sdl.SDL_SetAppMetadata({
    appname: metadata?.name ?? env[METADATA_ENV.name] ?? fallbackName ?? null,
    appversion: metadata?.version ?? env[METADATA_ENV.version] ?? null,
    appidentifier: metadata?.identifier ?? env[METADATA_ENV.identifier] ?? null,
  });

  if (!ok) {
    throw new Error(`SDL_SetAppMetadata failed: ${sdl.SDL_GetError()}`);
  }
}

export class App {
  /** The root window — closing it stops the app. */
  public readonly root: AppWindow;

  private readonly windows = new Map<number, AppWindow>();
  private readonly fontManager: FontManager;
  private readonly pendingDestroy: AppWindow[] = [];
  private readonly decoder = new EventDecoder();
  private readonly quitOnEscape: boolean;
  private readonly onFrameEnd?: (app: App) => void;
  private running = true;
  private frames_ = 0;

  public constructor(options: AppOptions) {
    this.quitOnEscape = options.quitOnEscape ?? true;
    this.onFrameEnd = options.onFrameEnd;
    this.fontManager = new FontManager(options.fonts);

    // Must run before SDL_Init: video backends read it during init
    setAppMetadata(options.metadata, options.title);

    if (!sdl.SDL_Init({ flags: SdlDefines.SDL_INIT_VIDEO })) {
      throw new Error(`SDL_Init failed: ${sdl.SDL_GetError()}`);
    }

    this.root = this.createWindow({
      title: options.title,
      width: options.width,
      height: options.height,
      resizable: true,
      backgroundColor: options.backgroundColor,
    });
  }

  public get frames(): number {
    return this.frames_;
  }

  /** Every live window (registry order: root first). */
  public get all(): AppWindow[] {
    return [...this.windows.values()];
  }

  public createWindow(options: Omit<AppWindowOptions, "fonts">): AppWindow {
    const handle = sdl.SDL_CreateWindow({
      title: options.title,
      w: options.width,
      h: options.height,
      // 0x2000 = SDL_WINDOW_HIGH_PIXEL_DENSITY (SDL_video.h:210 — a
      // #define the codegen doesn't scan). Without it the framebuffer is
      // 1× logical pixels and macOS upscales: soft text, jaggy edges.
      flags:
        (options.resizable ? SdlDefines.SDL_WINDOW_RESIZABLE : 0) |
        WINDOW_HIGH_PIXEL_DENSITY,
    });
    if (!handle) throw new Error(`SDL_CreateWindow: ${sdl.SDL_GetError()}`);

    const window = new AppWindow(options, handle, this.fontManager);
    this.windows.set(window.id, window);
    return window;
  }

  /**
   * Remove a window. The registry delete is immediate (future frames
   * skip it) but the SDL teardown is DEFERRED to end-of-frame: handlers
   * fire mid-dispatch, mid-iteration — destroying the renderer there
   * would make the same frame's paint hit a dead renderer.
   */
  public destroyWindow(window: AppWindow): void {
    if (!this.windows.has(window.id)) return;
    this.windows.delete(window.id);
    this.pendingDestroy.push(window);
    if (window === this.root) this.running = false; // root gone → exit
  }

  /**
   * Run until the root window closes. Per frame: poll + route events,
   * then the app body assigns each window's widget, then every window
   * reconciles → lays out → dispatches → paints.
   *
   * The frame delay awaits a timer instead of SDL_Delay: a native sleep
   * never yields to the JS event loop, which would starve any in-process
   * server (the devtools inspector) for the app's whole lifetime.
   * flying-pan's loop yields the same way.
   */
  public async run(frameBody: (app: App) => void): Promise<void> {
    while (this.running) {
      const frameStart = performance.now();

      const events = this.decoder.decode(() =>
        sdl.SDL_PollEvent({ event: this.decoder.data })
      );

      this.route(events);
      if (!this.running) break;

      frameBody(this);

      // Snapshot: handlers this frame may create windows (a live Map
      // iterator would visit them half-initialized) or destroy them.
      const windows = [...this.windows.values()];
      for (const window of windows) {
        window.reconcile();
        window.layout();
        window.dispatch(
          eventsForWindow(events.pointerEvents, window.id),
          eventsForWindow(events.keyboardEvents, window.id),
          eventsForWindow(events.wheelEvents, window.id)
        );
        window.paint(performance.now());
      }

      this.frames_++;
      this.flushDestroyQueue();
      this.onFrameEnd?.(this);

      // Subtract frame work time to hold ~60fps; setTimeout(0) still yields to
      // the event loop so in-process servers (devtools inspector) stay responsive.
      const delay = Math.max(0, FRAME_MS - (performance.now() - frameStart));
      await setTimeout(delay);
    }

    this.teardown();
  }

  /** Explicit stop — the run loop exits and tears down. */
  public quit(): void {
    this.running = false;
  }

  private route(events: DecodedEvents): void {
    if (events.quit) this.running = false;

    if (events.escape && this.quitOnEscape) this.running = false;

    for (const request of events.closeRequests) {
      if (request.windowId === this.root.id) {
        this.running = false; // root close — flying-pan's exit semantics
        continue;
      }
      const window = this.windows.get(request.windowId);
      if (window) this.destroyWindow(window);
    }
  }

  private flushDestroyQueue(): void {
    while (this.pendingDestroy.length > 0) {
      this.pendingDestroy.shift()!.destroy();
    }
  }

  private teardown(): void {
    this.flushDestroyQueue();
    for (const window of this.windows.values()) {
      window.destroy();
    }
    this.windows.clear();
    sdl.SDL_Quit();
  }
}

export { type DecodedEvents, EventDecoder } from "./events.ts";
export { AppWindow, type AppWindowOptions };
