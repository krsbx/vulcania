import type { Architecture, Platform } from "@vulcania/build";

export function resolveFolderName(
  platform: Platform,
  arch: Architecture
): `${Platform}-${Architecture}` {
  return `${platform}-${arch}`;
}
