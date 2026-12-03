import assert from "node:assert/strict";
import test from "node:test";
import { emptyDays, heatLevel, heatWeeks, niceMax, sparkPath, weekDelta, weekTotals } from "./dashboard-charts";

const day = (date: string, messages: number) => ({ date, messages, resolved: 0, handovers: 0 });

test("niceMax rounds up to 1/2/5 steps with a floor of 4", () => {
  assert.deepEqual([0, 3, 7, 12, 260].map(niceMax), [4, 4, 10, 20, 500]);
});

test("heatLevel buckets 0..4", () => {
  assert.deepEqual([0, 1, 50, 51, 100].map((v) => heatLevel(v, 100)), [0, 1, 2, 3, 4]);
});

test("heatWeeks aligns to Monday and pads to full weeks", () => {
  // 2026-12-02 is a Wednesday
  const rows = heatWeeks([day("2026-12-02", 4), day("2026-12-03", 8)]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].length, 7);
  assert.equal(rows[0][1].date, null);
  assert.equal(rows[0][2].date, "2026-12-02");
  assert.equal(rows[0][3].level, 4);
});

test("emptyDays ends on the given day with zeros", () => {
  const d = emptyDays(3, new Date(Date.UTC(2026, 11, 3)));
  assert.deepEqual(d.map((x) => x.date), ["2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.equal(d.every((x) => x.messages === 0), true);
});

test("weekTotals groups the last weeks, oldest first", () => {
  const s = emptyDays(14, new Date(Date.UTC(2026, 11, 3))).map((d) => ({ ...d, messages: 1 }));
  assert.deepEqual(weekTotals(s, "messages", 3), [0, 7, 7]);
});

test("weekDelta compares the last week with the one before", () => {
  assert.equal(weekDelta([...Array(7).fill(1), ...Array(7).fill(2)]), 1);
  assert.equal(weekDelta([...Array(7).fill(0), ...Array(7).fill(2)]), null);
  assert.equal(weekDelta([1, 2]), null);
});

test("sparkPath needs two points", () => {
  assert.equal(sparkPath([5]), "");
  assert.match(sparkPath([1, 2]), /^M4\.0 [\d.]+ L80\.0 6\.0$/);
});
