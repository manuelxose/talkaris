/**
 * M3.1: turn the wizard's confirmed page list into crawl entries. Only http(s) URLs on the allowed domains
 * are kept, each once, up to the crawl limit; an empty domain list allows any host, as urlAllowed does.
 */
export function selectedPageEntries(
  selected: unknown[],
  allowedDomains: string[],
  maxPages: number
): { url: string }[] {
  const seen = new Set<string>();
  const entries: { url: string }[] = [];
  for (const value of selected) {
    if (typeof value !== "string") continue;
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      continue;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") continue;
    const host = url.hostname.toLowerCase();
    if (allowedDomains.length && !allowedDomains.some((domain) => host === domain || host.endsWith(`.${domain}`))) continue;
    url.hash = "";
    const key = url.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ url: key });
    if (entries.length >= maxPages) break;
  }
  return entries;
}
