import { loadConfig } from "../config/index.ts";
import { injectVulcania } from "../dev/inject.ts";
import { inspectVulcania } from "../dev/inspect.ts";
import { assertConfigEntry } from "./asserts.ts";
import { configOption, defineCommand } from "./command/index.ts";

export const devCommand = defineCommand({
  name: "dev",
  summary: "Run vulcania development hot-reload + devtools server",
  options: {
    entry: {
      short: "e",
      description: "Vulcania app entrypoint (e.g. src/index.ts)",
    },
    inspect: {
      short: "i",
      type: "boolean",
      description: "Run inspect devtools server",
    },
    port: {
      short: "p",
      type: "number",
      description: "Server port for the devtools server",
    },
    frameIntervalMs: {
      short: "fi",
      type: "number",
      description: "Frame interval recorded in miliseconds",
    },
    treeIntervalMs: {
      short: "ti",
      type: "number",
      description: "Tree interval updated in miliseconds",
    },
    config: configOption,
  },
  async run({
    entry: entryFlag,
    inspect: inspectFlag,
    port: portFlag,
    frameIntervalMs: frameIntervalMsFlag,
    treeIntervalMs: treeIntervalMsFlag,
    config: configFlag,
  }): Promise<void> {
    const loaded = await loadConfig({ configFile: configFlag });

    if (!loaded) {
      throw new Error(`[Vulcania CLI] No vulcania.config.* found.`);
    }

    assertConfigEntry(loaded.config);

    const port =
      portFlag ??
      (loaded?.config?.inspect
        ? loaded.config.inspect === true
          ? // Undefined to use default value
            undefined
          : loaded.config.inspect.port
        : undefined);
    const frameIntervalMs =
      frameIntervalMsFlag ??
      (loaded?.config?.inspect
        ? loaded.config.inspect === true
          ? // Undefined to use default value
            undefined
          : loaded.config.inspect.frameIntervalMs
        : undefined);
    const treeIntervalMs =
      treeIntervalMsFlag ??
      (loaded?.config?.inspect
        ? loaded.config.inspect === true
          ? // Undefined to use default value
            undefined
          : loaded.config.inspect.treeIntervalMs
        : undefined);
    const entry = entryFlag ?? loaded?.config.entry;
    const inspect =
      inspectFlag != null
        ? inspectFlag
        : loaded?.config?.inspect === true || loaded?.config.inspect != null;

    if (!entry) {
      throw new Error(`[Vulcania CLI] Missing entrypoint`);
    }

    // Pre-built FFI must resolve before the App shells SDL_Init
    injectVulcania(loaded.path, loaded.config);

    if (inspect) {
      inspectVulcania(null, {
        port,
        frameIntervalMs,
        treeIntervalMsFlag,
        treeIntervalMs,
      });
    }
  },
});
