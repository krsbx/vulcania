import type { App } from "@vulcania/app";

/** The callback an entry passes to `app.run()` */
export interface FrameBody {
  (app: App): void;
}

export interface DevServerOptions {
  /** Absolute path of the app entry, the same file `vulcania pack` bundles */
  entry: string;
  /** Directory watched for changes, recursively */
  root: string;
  /** Directories under `root` whose changes never trigger a reload */
  ignore?: readonly string[];
  /** Config file: a change asks for a restart instead of reloading */
  configPath?: string;
  /** Called once, when the entry creates the `App` */
  onApp?(app: App): void;
}
