import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { APP_SPECIFIER, SHIM_URL } from "../constants.ts";

interface ResolveContext {
  parentURL?: string;
}

interface ResolveResult {
  url: string;
  shortCircuit?: boolean;
}

interface LoadResult {
  format: string;
  source: string;
  shortCircuit?: boolean;
}

interface RegisteredHooks {
  resolve: (
    specifier: string,
    context: ResolveContext,
    nextResolve: (specifier: string, context: ResolveContext) => ResolveResult
  ) => ResolveResult;
  load: (
    url: string,
    context: Record<string, unknown>,
    nextLoad: (url: string, context: Record<string, unknown>) => LoadResult
  ) => LoadResult;
}

let capturedHooks: RegisteredHooks | undefined;

const mockRegisterHooks = (hooks: RegisteredHooks): void => {
  capturedHooks = hooks;
};

const NODE_HOOKS_PATH = fileURLToPath(new URL("./node.ts", import.meta.url));
const MOCK_KEY = "__vulcaniaMockRegisterHooks";

(globalThis as Record<string, unknown>)[MOCK_KEY] = mockRegisterHooks;

Bun.plugin({
  name: "vulcania-test-mock-node-module",
  setup(build) {
    build.onLoad({ filter: /installer\/node\.ts(\?|$)/ }, () => {
      const source = readFileSync(NODE_HOOKS_PATH, "utf8").replace(
        'import { registerHooks } from "node:module";',
        `const registerHooks = (globalThis as Record<string, unknown>)[${JSON.stringify(MOCK_KEY)}] as typeof import("node:module").registerHooks;`
      );
      return { contents: source, loader: "ts" };
    });
  },
});

const mockedNodePath = "./node.ts?mocked=1";
const { installDevHooks } = (await import(
  mockedNodePath
)) as typeof import("./node.ts");

describe("node installDevHooks", () => {
  it("registers resolve and load hooks with node:module registerHooks", () => {
    const reported: string[] = [];
    installDevHooks((file) => reported.push(file));

    expect(capturedHooks).toBeDefined();
    const hooks = capturedHooks!;

    // @vulcania/app redirects to SHIM_URL with encoded real URL
    const appRes = hooks.resolve(
      APP_SPECIFIER,
      { parentURL: "file:///project/entry.ts?v=1" },
      () => ({ url: "file:///node_modules/@vulcania/app/index.js" })
    );
    expect(appRes).toEqual({
      url: `${SHIM_URL}?real=${encodeURIComponent("file:///node_modules/@vulcania/app/index.js")}`,
      shortCircuit: true,
    });

    // Unversioned parent or bare specifier passes straight through
    const passThrough = { url: "file:///node_modules/foo/index.js" };
    expect(
      hooks.resolve(
        "foo",
        { parentURL: "file:///project/entry.ts" },
        () => passThrough
      )
    ).toBe(passThrough);

    // node_modules result passes through without reporting
    const nmRes = { url: "file:///project/node_modules/pkg/index.js" };
    expect(
      hooks.resolve(
        "./pkg",
        { parentURL: "file:///project/entry.ts?v=2" },
        () => nmRes
      )
    ).toBe(nmRes);

    // Project file gets ?v=N and is reported via onFile
    const childRes = hooks.resolve(
      "./child.ts",
      { parentURL: "file:///project/entry.ts?v=2" },
      () => ({ url: "file:///project/child.ts" })
    );
    expect(childRes.url).toBe("file:///project/child.ts?v=2");
    expect(reported).toEqual(["/project/child.ts"]);

    // Non-SHIM load delegates to nextLoad
    const fallbackLoad: LoadResult = { format: "module", source: "export {};" };
    expect(
      hooks.load("file:///project/child.ts", {}, () => fallbackLoad)
    ).toBe(fallbackLoad);

    // SHIM load without real param throws
    expect(() => hooks.load(SHIM_URL, {}, () => fallbackLoad)).toThrow(
      "Malformed module URL"
    );

    // SHIM load with real param returns generated module source
    const shimLoaded = hooks.load(
      `${SHIM_URL}?real=${encodeURIComponent("file:///real/app.js")}`,
      {},
      () => fallbackLoad
    );
    expect(shimLoaded.format).toBe("module");
    expect(shimLoaded.shortCircuit).toBe(true);
    expect(shimLoaded.source).toContain("wrapApp(RealApp)");
  });
});
