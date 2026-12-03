import assert from "node:assert/strict";
import test from "node:test";
import { gaugePoint, heatLevel, heatWeeks, niceMax, sparkPath, weekTotals } from "./dashboard-charts";

const day = (date: string, messages: number) => ({ date, messages, resolved: 0, handovers: 0 });

test("niceMax rounds up to 1/2/5 steps", () => {
  assert.deepEqual([0, 1, 3, 7, 12, 260].map(niceMax), [1, 1, 5, 10, 20, 500]);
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

test("weekTotals groups the last weeks, oldest first", () => {
  const s = Array.from({ length: 14 }, (_, i) => day(new Date(Date.UTC(2026, 10, 20 + i)).toISOString().slice(0, 10), 1));
  assert.deepEqual(weekTotals(s, 3), [0, 7, 7]);
});

test("gaugePoint maps 0/50/100 onto the arc", () => {
  const r = (p: { x: number; y: number }) => [Math.round(p.x), Math.round(p.y)];
  assert.deepEqual(r(gaugePoint(0)), [30, 125]);
  assert.deepEqual(r(gaugePoint(50)), [120, 35]);
  assert.deepEqual(r(gaugePoint(100)), [210, 125]);
});

test("sparkPath needs two points", () => {
  assert.equal(sparkPath([5]), "");
  assert.match(sparkPath([1, 2, 3]), /^M4\.0 36\.0 L42\.0 20\.0 L80\.0 4\.0$/);
});
