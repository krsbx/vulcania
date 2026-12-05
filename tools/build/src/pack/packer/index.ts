import { Platform } from "../enums.ts";
import type { PackOptions } from "./types.ts";

export async function pack(options: PackOptions): Promise<void> {
  switch (options.platform) {
    case Platform.Windows:
      return (await import("./windows/index.ts")).pack(options);

    case Platform.Linux:
      return (await import("./linux/index.ts")).pack(options);

    case Platform.MacOS:
      return (await import("./mac/index.ts")).pack(options);
  }
}
