import type { ReleaseListResponse } from "./types.ts";

export async function getReleases(
  owner: string,
  repo: string
): Promise<ReleaseListResponse> {
  // Unauthenticated API calls are limited to 60/hour per IP, which shared CI
  // runners hit quickly. Use a token when one is provided (e.g. Actions'
  // GITHUB_TOKEN); local runs without it behave as before.
  const token = process.env.GITHUB_TOKEN;

  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/releases`,
    token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
  );

  if (!res.ok) throw new Error("Failed to fetch releases");

  const json = (await res.json()) as ReleaseListResponse;

  return json;
}
