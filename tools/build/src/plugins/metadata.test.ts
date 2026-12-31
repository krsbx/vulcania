import { describe, expect, it } from "bun:test";
import type { TsdownPlugin } from "tsdown";
import { appMetadataId, appMetadataPlugin } from "./metadata.ts";

function callResolveId(plugin: TsdownPlugin, source: string): unknown {
  const fn = plugin.resolveId;
  if (typeof fn !== "function") throw new Error("resolveId not callable");
  return (fn as (source: string) => unknown)(source);
}

function callLoad(plugin: TsdownPlugin, id: string): unknown {
  const fn = plugin.load;
  if (typeof fn !== "function") throw new Error("load not callable");
  return (fn as (id: string) => unknown)(id);
}

describe("appMetadataPlugin", () => {
  const plugin = appMetadataPlugin({
    name: "Demo App",
    version: "1.2.3",
    identifier: "com.example.demo",
  });

  it("resolves appMetadataId to virtual module id", () => {
    expect(callResolveId(plugin, appMetadataId)).toBe(`\0${appMetadataId}`);
    expect(callResolveId(plugin, "other-module")).toBeNull();
  });

  it("returns null from load for other ids", () => {
    expect(callLoad(plugin, appMetadataId)).toBeNull();
    expect(callLoad(plugin, "\0something-else")).toBeNull();
  });

  it("emits process.env assignments for metadata", () => {
    expect(callLoad(plugin, `\0${appMetadataId}`)).toBe(
      [
        'process.env.VULCANIA_APP_NAME = "Demo App";',
        'process.env.VULCANIA_APP_VERSION = "1.2.3";',
        'process.env.VULCANIA_APP_ID = "com.example.demo";',
      ].join("\n")
    );
  });
});
