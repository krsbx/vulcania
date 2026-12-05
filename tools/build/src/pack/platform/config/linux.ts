import type { LinuxMetadata } from "../../types.ts";
import { Ini } from "./ini/index.ts";

export function toDesktopEntry(metadata: LinuxMetadata): string {
  let desktop = "[Desktop Entry]\n";

  let categories = metadata.categories?.join?.(";") ?? "Utility;Development;";

  if (!categories.endsWith(";")) {
    categories += ";";
  }

  const ini = new Ini({
    Type: "Application",
    Name: metadata.displayName,
    Comment: metadata.description ?? "",
    Exec: `./${metadata.name}`,
    Icon: metadata.icon,
    Terminal: false,
    Categories: categories,
    GenericName: metadata.genericName ?? metadata.displayName,
    StartupNotify: true,
    StartupWMClass: metadata.name,
    "X-AppImage-Id": metadata.bundleId,
  });

  desktop += ini;

  return desktop;
}
