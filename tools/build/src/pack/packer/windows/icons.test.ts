import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { Data, type NtExecutableResource, Resource } from "resedit";
import { patchIcon } from "./icons.ts";

describe("pack/packer/windows/icons", () => {
  let readFileSpy: ReturnType<typeof spyOn<typeof fsPromises, "readFile">>;
  let iconFromSpy: ReturnType<typeof spyOn<typeof Data.IconFile, "from">>;
  let groupFromSpy: ReturnType<
    typeof spyOn<typeof Resource.IconGroupEntry, "fromEntries">
  >;
  let replaceSpy: ReturnType<
    typeof spyOn<typeof Resource.IconGroupEntry, "replaceIconsForResource">
  >;

  const resource = { entries: [] } as unknown as NtExecutableResource;

  beforeEach(() => {
    readFileSpy = spyOn(fsPromises, "readFile").mockResolvedValue(
      Buffer.from("ico") as never
    );
    iconFromSpy = spyOn(Data.IconFile, "from").mockReturnValue({
      icons: [{ data: Buffer.from("icon-data") }],
    } as never);
    groupFromSpy = spyOn(
      Resource.IconGroupEntry,
      "fromEntries"
    ).mockReturnValue([] as never);
    replaceSpy = spyOn(
      Resource.IconGroupEntry,
      "replaceIconsForResource"
    ).mockImplementation(() => {});
  });

  afterEach(() => {
    readFileSpy.mockRestore();
    iconFromSpy.mockRestore();
    groupFromSpy.mockRestore();
    replaceSpy.mockRestore();
  });

  it("returns immediately when icon is omitted", async () => {
    await patchIcon({ icon: undefined as unknown as string, resource });
    expect(readFileSpy).not.toHaveBeenCalled();
  });

  it("rejects non-.ico icons", async () => {
    await expect(
      patchIcon({ icon: "/assets/app.png", resource })
    ).rejects.toThrow("Windows only supports .ico icon!");
  });

  it("uses default group id 1 / lang 1033 when no icon group exists", async () => {
    await patchIcon({ icon: "/assets/app.ICO", resource });

    expect(readFileSpy).toHaveBeenCalledWith("/assets/app.ICO");
    expect(replaceSpy).toHaveBeenCalledWith(resource.entries, 1, 1033, [
      Buffer.from("icon-data"),
    ]);
  });

  it("reuses existing icon group id and language", async () => {
    groupFromSpy.mockReturnValue([{ id: 7, lang: 2057 }] as never);

    await patchIcon({ icon: "/assets/app.ico", resource });

    expect(replaceSpy).toHaveBeenCalledWith(resource.entries, 7, 2057, [
      Buffer.from("icon-data"),
    ]);
  });
});
