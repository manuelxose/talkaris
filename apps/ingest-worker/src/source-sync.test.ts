import assert from "node:assert/strict";
import test from "node:test";
import { urlsToRemove } from "./source-sync.js";

test("urlsToRemove drops gone pages always and missing pages only after a complete clean crawl", () => {
  const indexed = ["https://a.test/kept", "https://a.test/gone", "https://a.test/missing"];
  const crawl = { seen: ["https://a.test/kept"], gone: ["https://a.test/gone"] };
  assert.deepEqual(urlsToRemove(indexed, { ...crawl, failed: 0, complete: true }), ["https://a.test/gone", "https://a.test/missing"]);
  assert.deepEqual(urlsToRemove(indexed, { ...crawl, failed: 1, complete: true }), ["https://a.test/gone"]);
  assert.deepEqual(urlsToRemove(indexed, { ...crawl, failed: 0, complete: false }), ["https://a.test/gone"]);
  assert.deepEqual(urlsToRemove(indexed, { seen: indexed, gone: [], failed: 0, complete: true }), []);
});
