export { Architecture, Library, Platform } from "../../../shared/enums.ts";

export const LibraryRelativeDir = {
  Windows: "../lib",
  Linux: "../lib",
  MacOS: "../../Resources/lib",
} as const;

export type LibraryRelativeDir =
  (typeof LibraryRelativeDir)[keyof typeof LibraryRelativeDir];
