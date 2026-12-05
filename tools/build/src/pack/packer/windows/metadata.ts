import { type NtExecutableResource, Resource } from "resedit";
import type { WindowsSeaMetadata } from "../../types.ts";
import type { WindowsPackOptions } from "../types";

/**
 * Version-info values for the .exe, with their fallbacks in one place:
 * used both for Bun's compile-time `compile.windows` and for patchExe.
 */
export function resolveWindowsMetadata(
  options: WindowsPackOptions
): WindowsSeaMetadata {
  return {
    hideConsole: !options.console,
    icon: options.icon || undefined,
    title: options.displayName,
    publisher: options.companyName || options.author || undefined,
    version: options.version,
    description:
      options.fileDescription || options.description || options.displayName,
    copyright:
      options.copyright ||
      (options.author
        ? `Copyright © ${new Date().getFullYear()} ${options.author}`
        : undefined),
  };
}

export interface PatchExeOptions extends WindowsPackOptions {
  resource: NtExecutableResource;
}

export async function patchExe(options: PatchExeOptions): Promise<void> {
  const [major, minor, revision] = options.version.split(".").map(Number) as [
    number,
    number,
    number,
  ];

  const viList = Resource.VersionInfo.fromEntries(options.resource.entries);
  const vi = viList[0];

  if (!vi) {
    throw new Error(
      "No VERSIONINFO resource found in the SEA binary; cannot patch metadata."
    );
  }

  // Reuse the string table already in the binary (node.exe ships en-US /
  // Unicode). Writing to a different language would add a second table and
  // Explorer could keep showing Node's strings.
  const language = vi.getAllLanguagesForStringValues()[0] ?? {
    lang: 1033,
    codepage: 1200,
  };

  // Update .exe metadata
  vi.setFileVersion(major, minor, revision, 0, language.lang);
  vi.setProductVersion(major, minor, revision, 0, language.lang);
  const values = resolveWindowsMetadata(options);

  vi.setStringValues(language, {
    ProductName: values.title,
    FileDescription: values.description,
    FileVersion: values.version,
    ProductVersion: values.version,
    CompanyName: values.publisher ?? "",
    LegalCopyright: values.copyright ?? "",
    InternalName: options.name,
    OriginalFilename: `${options.name}.exe`,
    Comments: options.description || "",
  });
  vi.outputToResourceEntries(options.resource.entries);
}
