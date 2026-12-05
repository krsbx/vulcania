import { type NtExecutableResource, Resource } from "resedit";
import type { WindowsPackOptions } from "../types";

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
  vi.setStringValues(language, {
    ProductName: options.displayName,
    FileDescription:
      options.fileDescription || options.description || options.displayName,
    FileVersion: options.version,
    ProductVersion: options.version,
    CompanyName: options.companyName || options.author || "",
    LegalCopyright:
      options.copyright ||
      (options.author
        ? `Copyright © ${new Date().getFullYear()} ${options.author}`
        : ""),
    InternalName: options.name,
    OriginalFilename: `${options.name}.exe`,
    Comments: options.description || "",
  });
  vi.outputToResourceEntries(options.resource.entries);
}
