/**
 * M3.6: which of a source's indexed URLs a crawl shows are gone. Pages that answered 404/410 always go.
 * Pages the crawl no longer found go only when the crawl covered the source's whole page list (complete)
 * and no page failed for another reason, so a timeout or a capped sitemap never deletes content.
 */
export function urlsToRemove(
  indexed: string[],
  crawl: { seen: string[]; gone: string[]; failed: number; complete: boolean }
): string[] {
  const seen = new Set(crawl.seen);
  const gone = new Set(crawl.gone);
  const pruneMissing = crawl.complete && crawl.failed === 0;
  return indexed.filter((url) => !seen.has(url) && (gone.has(url) || pruneMissing));
}
