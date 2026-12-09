import assert from "node:assert/strict";
import test from "node:test";
import { selectedPageEntries } from "./selected-pages.js";

test("selectedPageEntries keeps allowed http(s) pages once, up to the limit", () => {
  const pages = [
    "https://example.com/a",
    "https://example.com/a#top",
    "https://docs.example.com/b",
    "https://evil.test/c",
    "ftp://example.com/d",
    "not a url",
    42,
    "https://example.com/e",
  ];
  assert.deepEqual(selectedPageEntries(pages, ["example.com"], 10), [
    { url: "https://example.com/a" },
    { url: "https://docs.example.com/b" },
    { url: "https://example.com/e" },
  ]);
  assert.equal(selectedPageEntries(pages, ["example.com"], 2).length, 2);
  assert.equal(selectedPageEntries(["https://evil.test/c"], [], 10).length, 1);
});
