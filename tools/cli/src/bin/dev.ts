import type { InspectHandle } from "@vulcania/devtools";
import { dirname, resolve } from "node:path";
import { loadConfig } from "../config/index.ts";
import { injectVulcania } from "../dev/inject.ts";
import { assertConfigEntry, assertConfigLibrary } from "./asserts.ts";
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
      type: "number",
      description: "Frame interval recorded in miliseconds",
    },
    treeIntervalMs: {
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

    const { config, path } = loaded;

    assertConfigEntry(config);
    assertConfigLibrary(config);

    const configDir = dirname(path);

    // `--entry` is a CLI flag: relative to the working directory. The
    // config's paths are relative to the config file.
    const entry = entryFlag
      ? resolve(entryFlag)
      : resolve(configDir, config.entry);

    // `inspect: true` runs the inspector with its defaults
    const inspectConfig =
      typeof config.inspect === "object" && config.inspect !== null
        ? config.inspect
        : {};
    const inspect = inspectFlag ?? config.inspect;
    const inspectOptions = {
      port: portFlag ?? inspectConfig.port ?? undefined,
      frameIntervalMs: frameIntervalMsFlag ?? inspectConfig.frameIntervalMs,
      treeIntervalMs: treeIntervalMsFlag ?? inspectConfig.treeIntervalMs,
    };

    // Pre-built FFI must resolve before anything loads the SDL bindings,
    // so the dev runtime and the inspector are only imported after this
    injectVulcania(path, config);

    const [{ DevServer }, { inspectVulcania }] = await Promise.all([
      import("../dev/server.ts"),
      import("../dev/inspect.ts"),
    ]);

    let inspector: InspectHandle | null = null;

    const server = new DevServer({
      entry,
      root: configDir,
      configPath: path,
      // Outputs of `vulcania pack` / `download` never trigger a reload
      ignore: [
        resolve(configDir, config.output ?? "dist"),
        resolve(configDir, config.library),
      ],
      onApp: (app) => {
        if (!inspect) return;

        inspector = inspectVulcania(app, inspectOptions);

        console.log(
          `[Vulcania CLI] Inspector on http://127.0.0.1:${inspector.port}`
        );
      },
    });

    try {
      await server.start();
    } finally {
      // Assigned in the onApp callback, which TS can't see
      await (inspector as InspectHandle | null)?.close();
    }

    // Timers leaked by replaced loads could keep the process alive after
    // the window closed. Unref'd, so a clean exit doesn't wait for it.
    setTimeout(() => process.exit(), 1000).unref();
  },
});
