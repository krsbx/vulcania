import { readFile, writeFile } from "node:fs/promises";
import { NtExecutable, NtExecutableResource } from "resedit";
import { resolveOutputPath } from "../../resolver.ts";
import { packFactories } from "../shared.ts";
import type { WindowsPackOptions } from "../types.ts";
import { patchIcon } from "./icons.ts";
import { patchExe } from "./metadata.ts";

export async function pack(options: WindowsPackOptions): Promise<void> {
  await packFactories(options, async (seaOptions) => {
    // Exe output path
    const output = resolveOutputPath(seaOptions);

    const data = await readFile(output);
    const exe = NtExecutable.from(data, { ignoreCert: true });
    const res = NtExecutableResource.from(exe);

    // Patch metadata
    await patchExe({ ...options, resource: res });

    // Replace icons
    await patchIcon({ icon: options.icon, resource: res });

    res.outputResource(exe);

    // Write new patched .exe file
    await writeFile(output, Buffer.from(exe.generate()));
  });
}
