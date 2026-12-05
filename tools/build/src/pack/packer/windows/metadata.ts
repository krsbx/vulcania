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
    throw new Error("Failed to pack Windows packages!");
  }

  // Update .exe metadata
  vi.setFileVersion(major, minor, revision, 0, 1033);
  vi.setProductVersion(major, minor, revision, 0, 1033);
  vi.setStringValues(
    {
      lang: 1033,
      codepage: 1200,
    },
    {
      FileVersion: options.version,
      ProductVersion: options.version,
      FileDescription: options.fileDescription || "",
      ProductName: options.displayName,
    }
  );
  vi.outputToResourceEntries(options.resource.entries);
}
