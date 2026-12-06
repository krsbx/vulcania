import type { Architecture, Platform } from "@vulcania/build";
import type {
  AppMetadata,
  LinuxExtendMetadata,
  MacOSExtendMetadata,
  WindowsExtendMetadata,
} from "@vulcania/build/pack";

export interface VulcaniaConfig extends Omit<AppMetadata, "architecture"> {
  platform: {
    [Platform.Windows]?: WindowsExtendMetadata | null;
    [Platform.Linux]?: LinuxExtendMetadata | null;
    [Platform.MacOS]?: MacOSExtendMetadata | null;
  };
  library: {
    [Platform.Windows]?: string | null;
    [Platform.Linux]?: string | null;
    [Platform.MacOS]?: string | null;
  };
  architecture?: {
    [Platform.MacOS]?: Architecture | null;
  };
}

/** What a `vulcania.config.*` file may `export default`. */
export type VulcaniaConfigExport =
  | VulcaniaConfig
  | Promise<VulcaniaConfig>
  | (() => VulcaniaConfig | Promise<VulcaniaConfig>);
