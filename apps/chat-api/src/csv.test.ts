import assert from "node:assert/strict";
import test from "node:test";
import { csvCell, toCsv } from "./csv.js";

test("csvCell quotes, keeps line breaks and international text, and neutralizes formulas", () => {
  assert.equal(csvCell('say "hi", ok'), '"say ""hi"", ok"');
  assert.equal(csvCell("line 1\nline 2"), '"line 1\nline 2"');
  assert.equal(csvCell("Ñandú 日本 café"), '"Ñandú 日本 café"');
  assert.equal(csvCell("=HYPERLINK(\"x\")"), '"\'=HYPERLINK(""x"")"');
  for (const lead of ["+1", "-2", "@cmd", "\tx", "\rx"]) assert.ok(csvCell(lead).startsWith("\"'"), lead);
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell(new Date("2026-01-02T03:04:05Z")), '"2026-01-02T03:04:05.000Z"');
  assert.equal(csvCell({ a: 1 }), '"{""a"":1}"');
});

test("toCsv writes a BOM, a header and CRLF rows", () => {
  assert.equal(toCsv(["a", "b"], [[1, "x"]]), '﻿"a","b"\r\n"1","x"\r\n');
});
