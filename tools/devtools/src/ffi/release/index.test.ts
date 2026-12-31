import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { getReleases } from "./index.ts";

const originalToken = process.env.GITHUB_TOKEN;

afterEach(() => {
  if (originalToken === undefined) {
    delete process.env.GITHUB_TOKEN;
  } else {
    process.env.GITHUB_TOKEN = originalToken;
  }
});

describe("getReleases", () => {
  it("fetches releases without auth header when GITHUB_TOKEN is unset", async () => {
    delete process.env.GITHUB_TOKEN;
    const payload = [{ tag_name: "SDL3-3.4.18", assets: [] }];
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 })
    );
    try {
      const releases = await getReleases("krsbx", "vulcania");
      expect(releases).toEqual(payload as never);
      expect(fetchSpy).toHaveBeenCalledWith(
        "https://api.github.com/repos/krsbx/vulcania/releases",
        undefined
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("sends Bearer token when GITHUB_TOKEN is set", async () => {
    process.env.GITHUB_TOKEN = "secret-token";
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([]), { status: 200 })
    );
    try {
      await getReleases("owner", "repo");
      expect(fetchSpy).toHaveBeenCalledWith(
        "https://api.github.com/repos/owner/repo/releases",
        { headers: { Authorization: "Bearer secret-token" } }
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("throws when GitHub API returns non-ok response", async () => {
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("rate limited", { status: 403 })
    );
    try {
      await expect(getReleases("owner", "repo")).rejects.toThrow(
        "Failed to fetch releases"
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
