import { chmod, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export interface WriteScriptsOptions {
  /** Directory of the packaged app, where the scripts are written */
  packageDir: string;
  /** Binary file name (and install folder name) */
  name: string;
  /** Desktop file ID / icon name */
  bundleId: string;
  /** Human readable name, used in messages */
  displayName: string;
  /** Icon extension inside the package: `.png` or `.svg` */
  iconExt: string;
}

/** Single-quotes a value for POSIX sh */
function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

// Shared header: baked-in values and the XDG locations, so install and
// uninstall always agree on where things go. Per-user, no root needed.
function header(options: WriteScriptsOptions): string {
  const iconSize = options.iconExt === ".svg" ? "scalable" : "256x256";

  return `#!/bin/sh
set -eu

APP_NAME=${shellQuote(options.name)}
APP_ID=${shellQuote(options.bundleId)}
DISPLAY_NAME=${shellQuote(options.displayName)}
ICON_FILE=${shellQuote(`${options.bundleId}${options.iconExt}`)}

DATA_HOME=\${XDG_DATA_HOME:-"$HOME/.local/share"}
INSTALL_DIR="$DATA_HOME/$APP_NAME"
DESKTOP_DIR="$DATA_HOME/applications"
ICON_DIR="$DATA_HOME/icons/hicolor/${iconSize}/apps"

# Let launchers pick up the change now instead of on next login
refresh_caches() {
  if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$DESKTOP_DIR" >/dev/null 2>&1 || true
  fi
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache -q -t "$DATA_HOME/icons/hicolor" >/dev/null 2>&1 || true
  fi
}
`;
}

function installScript(options: WriteScriptsOptions): string {
  return `${header(options)}
SRC_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

# The path goes into Exec= inside double quotes; these would need escaping
case "$INSTALL_DIR" in
  *[\\"\\$\\\`\\\\]*)
    echo "Install path contains unsupported characters: $INSTALL_DIR" >&2
    exit 1
    ;;
esac

# Copy the app (skip when running install.sh from the installed copy)
if [ "$SRC_DIR" != "$INSTALL_DIR" ]; then
  rm -rf "$INSTALL_DIR"
  mkdir -p "$INSTALL_DIR"
  cp -R "$SRC_DIR/." "$INSTALL_DIR/"
fi

# Desktop entry: swap the relative (%k) Exec for the absolute installed path
mkdir -p "$DESKTOP_DIR"
{
  grep -v '^Exec=' "$SRC_DIR/$APP_ID.desktop"
  printf 'Exec="%s"\\n' "$INSTALL_DIR/$APP_NAME"
} > "$DESKTOP_DIR/$APP_ID.desktop"

# Icon, named after the app ID (Icon= in the desktop entry)
mkdir -p "$ICON_DIR"
cp "$SRC_DIR/$ICON_FILE" "$ICON_DIR/$ICON_FILE"

refresh_caches

echo "Installed $DISPLAY_NAME to $INSTALL_DIR"
echo "Uninstall with: $INSTALL_DIR/uninstall.sh"
`;
}

function uninstallScript(options: WriteScriptsOptions): string {
  return `${header(options)}
rm -f "$DESKTOP_DIR/$APP_ID.desktop" "$ICON_DIR/$ICON_FILE"
rm -rf "$INSTALL_DIR"

refresh_caches

echo "Uninstalled $DISPLAY_NAME"
`;
}

export async function writeScripts(
  options: WriteScriptsOptions
): Promise<void> {
  const scripts = {
    "install.sh": installScript(options),
    "uninstall.sh": uninstallScript(options),
  };

  for (const [file, content] of Object.entries(scripts)) {
    const target = resolve(options.packageDir, file);

    await writeFile(target, content);
    await chmod(target, 0o755);
  }
}
