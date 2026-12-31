import { Architecture } from "@vulcania/build";
import { defineConfig } from "@vulcania/cli";

export default defineConfig({
  name: "hello",
  displayName: "Hello Vulcania",
  author: "KRSBX",
  description: "Vulcania packer smoke test",
  version: "0.1.0",
  bundleId: "com.krsbx.vulcania.hello",
  // Paths are relative to this file
  entry: "./examples/dashboard.ts",
  library: "ffi",
  // Not "dist": that's this package's own build output
  output: "out",
  platform: {
    macos: {
      icon: "./examples/assets/icon.icns",
      category: "public.app-category.developer-tools",
    },
  },
  architecture: {
    macos: Architecture.ARM64,
  },
  libraries: {
    SDL_shadercross: false,
    SDL3: true,
    SDL3_image: true,
    SDL3_mixer: true,
    SDL3_ttf: true,
  },
});
