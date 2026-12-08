export { Architecture, Library, Platform } from "../../../shared/enums.ts";

export const AssetExtension = {
  Windows: ".zip",
  Linux: ".tar.gz",
  MacOS: ".tar.gz",
} as const;

export type AssetExtension =
  (typeof AssetExtension)[keyof typeof AssetExtension];
