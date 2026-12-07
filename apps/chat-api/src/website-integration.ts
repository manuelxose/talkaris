import { assertSafeUrl, safeFetch, UnsafeUrlError } from "@tecnoria-chat/infrastructure";
const DEFAULT_DISCOVERY_TIMEOUT_MS = 8_000;
const CANONICAL_SOURCE_KEY = "website-public";

export type WebsiteDiscoveryMode = "sitemap" | "html";

export type WebsiteDiscoveryResult = {
  detectedMode: WebsiteDiscoveryMode;
  entryUrl: string;
};

type FetchLike = (url: string) => Promise<{ ok: boolean; text(): string | Promise<string> }>;

// Discovery fetches go through the shared outbound policy (M1.5).
const policyFetch: FetchLike = (url) => safeFetch(url, {
  timeoutMs: DEFAULT_DISCOVERY_TIMEOUT_MS,
  maxBytes: 2 * 1024 * 1024,
  headers: { "user-agent": "TalkarisWebsiteDiscovery/1.0 (+https://talkaris.com)" },
});

export function canonicalWebsiteSourceKey(): string {
  return CANONICAL_SOURCE_KEY;
}

export function normalizeWebsiteBaseUrl(input: string): string {
  const url = assertSafeUrl(input);
  url.hash = "";
  url.search = "";
  if (!url.pathname || url.pathname === "/") {
    url.pathname = "/";
    return url.toString();
  }
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.toString();
}

export function inferAllowedDomains(baseUrl: string): string[] {
  return [new URL(baseUrl).hostname];
}

export function extractSitemapUrlsFromRobots(robotsBody: string, baseUrl: string): string[] {
  const base = new URL(baseUrl);
  const discovered = robotsBody
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^sitemap:/i.test(line))
    .map((line) => line.replace(/^sitemap:/i, "").trim())
    .filter(Boolean)
    .map((candidate) => {
      try {
        return new URL(candidate, base).toString();
      } catch {
        return null;
      }
    })
    .filter((candidate): candidate is string => Boolean(candidate));

  return [...new Set(discovered)];
}

export async function discoverWebsiteEntry(
  baseUrl: string,
  fetchImpl: FetchLike = policyFetch
): Promise<WebsiteDiscoveryResult> {
  const normalizedBase = normalizeWebsiteBaseUrl(baseUrl);
  const robotsUrl = new URL("/robots.txt", normalizedBase).toString();
  const robotsBody = await safeFetchText(robotsUrl, fetchImpl);
  const robotCandidates = robotsBody ? extractSitemapUrlsFromRobots(robotsBody, normalizedBase) : [];
  for (const candidate of robotCandidates) {
    if (await urlExists(candidate, fetchImpl)) {
      return { detectedMode: "sitemap", entryUrl: candidate };
    }
  }

  const directCandidates = [
    new URL("/sitemap.xml", normalizedBase).toString(),
    new URL("/sitemap_index.xml", normalizedBase).toString(),
  ];
  for (const candidate of directCandidates) {
    if (await urlExists(candidate, fetchImpl)) {
      return { detectedMode: "sitemap", entryUrl: candidate };
    }
  }

  return {
    detectedMode: "html",
    entryUrl: normalizedBase,
  };
}

export function buildCanonicalWidgetSnippet(config: {
  siteKey: string;
  apiBase: string;
  widgetBaseUrl: string;
  assetVersion?: string | null;
}): string {
  const widgetBaseUrl = ensureTrailingSlash(config.widgetBaseUrl);
  const lines = [
    "<script>",
    "  window.TalkarisWidgetConfig = {",
    `    siteKey: "${escapeForDoubleQuotedJs(config.siteKey)}",`,
    `    apiBase: "${escapeForDoubleQuotedJs(config.apiBase)}",`,
    `    widgetBaseUrl: "${escapeForDoubleQuotedJs(widgetBaseUrl)}"${config.assetVersion ? "," : ""}`,
  ];
  if (config.assetVersion) {
    lines.push(`    assetVersion: "${escapeForDoubleQuotedJs(config.assetVersion)}"`);
  }
  lines.push("  };");
  lines.push("</script>");
  lines.push(`<script async src="${new URL("embed.js", widgetBaseUrl).toString()}"></script>`);
  return lines.join("\n");
}

async function safeFetchText(url: string, fetchImpl: FetchLike): Promise<string | null> {
  try {
    const response = await fetchImpl(url);
    return response.ok ? await response.text() : null;
  } catch (error) {
    if (error instanceof UnsafeUrlError) throw error;
    return null;
  }
}

async function urlExists(url: string, fetchImpl: FetchLike): Promise<boolean> {
  try {
    return (await fetchImpl(url)).ok;
  } catch (error) {
    if (error instanceof UnsafeUrlError) throw error;
    return false;
  }
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

function escapeForDoubleQuotedJs(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
