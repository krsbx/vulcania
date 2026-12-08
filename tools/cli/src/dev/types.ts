import type { App } from "@vulcania/app";

export interface DevServerOptions {
  /** Absolute path of the app entry, the same file `vulcania pack` bundles */
  entry: string;
  /** Config file: a change asks for a restart instead of reloading */
  configPath?: string;
  /** Called once, when the entry creates the `App` */
  onApp?(app: App): void;
}
