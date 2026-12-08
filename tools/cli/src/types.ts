import type { Architecture, Platform } from "@vulcania/build";
import type {
  AppMetadata,
  LinuxExtendMetadata,
  MacOSExtendMetadata,
  WindowsExtendMetadata,
} from "@vulcania/build/pack";

export interface VulcaniaConfig extends Omit<AppMetadata, "architecture"> {
  /**
   * Platform specific metadata, will be also
   * used to detect which platform pre-built FFI to download and packing
   */
  platform: {
    [Platform.Windows]?: WindowsExtendMetadata | null;
    [Platform.Linux]?: LinuxExtendMetadata | null;
    [Platform.MacOS]?: MacOSExtendMetadata | null;
  };
  /**
   * Pre-built FFI locations to store for each platforms,
   * will also used to load the pre-build FFI for development
   * and when packing the projects
   */
  library: string;
  /**
   * Entrypoint of the vulcania app
   */
  entry: string;
  /**
   * Destinations folder to store the packing output
   * @default "dist"
   */
  output?: string;
  /**
   * Architecture configurations for specific platforms
   */
  architecture?: {
    [Platform.MacOS]?: Architecture | null;
    [Platform.Windows]?: Architecture | null;
    [Platform.Linux]?: Architecture | null;
  };
  /**
   * Devtools inspect
   *
   * If set to `true` inspect server will run with all the default values.
   */
  inspect?:
    | {
        /**
         * Port for running the devtools inspect server
         * @default 6060
         */
        port?: number | null;
        /**
         * Test seam — tighten the sampler periods.
         * @default 100
         */
        frameIntervalMs?: number;
        /**
         * Test seam.
         * @default 250
         */
        treeIntervalMs?: number;
      }
    | boolean;
}

/** What a `vulcania.config.*` file may `export default`. */
export type VulcaniaConfigExport =
  | VulcaniaConfig
  | Promise<VulcaniaConfig>
  | (() => VulcaniaConfig | Promise<VulcaniaConfig>);
