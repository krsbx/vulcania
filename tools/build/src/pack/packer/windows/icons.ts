import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { Data, type NtExecutableResource, Resource } from "resedit";
import type { WindowsPackOptions } from "../types";

export interface PatchIconOptions {
  icon: WindowsPackOptions["icon"];
  resource: NtExecutableResource;
}

export async function patchIcon(options: PatchIconOptions): Promise<void> {
  if (!options.icon) return;

  const ext = extname(options.icon).toLowerCase();

  if (ext !== ".ico") {
    throw new Error("Windows only supports .ico icon!");
  }

  const data = await readFile(options.icon);

  const icon = Data.IconFile.from(data);
  const groups = Resource.IconGroupEntry.fromEntries(options.resource.entries);
  const iconGroup = groups[0];
  const iconGroupId = iconGroup ? iconGroup.id : 1;
  const iconLang = iconGroup ? iconGroup.lang : 1033;

  Resource.IconGroupEntry.replaceIconsForResource(
    options.resource.entries,
    iconGroupId,
    iconLang,
    icon.icons.map((item) => item.data)
  );
}
