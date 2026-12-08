import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Ini } from "../../platform/index.ts";
import type { LinuxPackOptions } from "../types.ts";

export interface WriteDesktopOptions extends LinuxPackOptions {
  /** Directory of the packaged app, where `<bundleId>.desktop` is written */
  packageDir: string;
}

export async function writeDesktop(
  options: WriteDesktopOptions
): Promise<void> {
  const ini = new Ini({
    "Desktop Entry": {
      Type: "Application",
      // Desktop Entry spec version, not the app version
      Version: "1.5",
      Name: options.displayName,
      GenericName: options.genericName,
      Comment: options.description,
      // Runs the binary next to this .desktop file, wherever the folder is
      // (`%k` = path of the .desktop file), so the shipped entry launches
      // without installing. install.sh rewrites this line to the absolute
      // installed path. The Ini writer doubles the backslashes, as the spec
      // requires before Exec's own quoting rules apply.
      Exec: `sh -c "exec \\"\\$(dirname \\"\\$1\\")/${options.name}\\"" sh %k`,
      // Icon theme name, not a path: install.sh copies the PNG to
      // ~/.local/share/icons/hicolor/256x256/apps/<bundleId>.png. Not
      // installed, launchers show a generic icon (Icon= can't be relative).
      Icon: options.bundleId,
      Terminal: false,
      Categories: options.categories?.length ? options.categories : ["Utility"],
      StartupNotify: true,
      // Must match the identifier passed to SDL_SetAppMetadata (Wayland
      // app_id / X11 WM_CLASS) so the window gets this entry's icon
      StartupWMClass: options.bundleId,
    },
  });

  // Desktop file ID = file name. Wayland matches it against the window's
  // app_id, so it must be `<bundleId>.desktop`.
  await writeFile(
    resolve(options.packageDir, `${options.bundleId}.desktop`),
    ini.toString()
  );
}
