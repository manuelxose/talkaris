import { AnalyticsTrends } from "../../core/models";

export type DayPoint = AnalyticsTrends["dailySeries"][number];

export interface HeatCell { date: string | null; messages: number; level: number }

const DAY_MS = 86_400_000;

export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Line path for a sparkline in a w×h box. */
export function sparkPath(values: number[], w = 84, h = 40, pad = 4): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  return values
    .map((v, i) => {
      const x = pad + (i * (w - 2 * pad)) / (values.length - 1);
      const y = h - pad - ((v - min) / span) * (h - 2 * pad);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

/** Round up to 1, 2 or 5 × 10^k so the axis reads cleanly. */
export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 5, 10].find((m) => m * p >= v) ?? 10) * p;
}

export const heatLevel = (v: number, max: number): number =>
  v <= 0 || max <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4));

/** Rows of seven cells, Monday first, oldest week on top; days outside the series are blank. */
export function heatWeeks(series: DayPoint[]): HeatCell[][] {
  if (!series.length) return [];
  const max = Math.max(...series.map((d) => d.messages));
  const lead = (new Date(series[0].date).getUTCDay() + 6) % 7;
  const blank: HeatCell = { date: null, messages: 0, level: 0 };
  const cells: HeatCell[] = [
    ...Array.from({ length: lead }, () => blank),
    ...series.map((d) => ({ date: d.date, messages: d.messages, level: heatLevel(d.messages, max) })),
  ];
  while (cells.length % 7) cells.push(blank);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Message totals for the last `weeks` seven-day blocks, oldest first. */
export function weekTotals(series: DayPoint[], weeks = 4): number[] {
  if (!series.length) return [];
  const end = new Date(series[series.length - 1].date).getTime();
  const out = Array.from({ length: weeks }, () => 0);
  for (const d of series) {
    const back = Math.floor((end - new Date(d.date).getTime()) / (7 * DAY_MS));
    if (back >= 0 && back < weeks) out[weeks - 1 - back] += d.messages;
  }
  return out;
}

/* Gauge: a half circle centred at (120,125), radius 90. */
export const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
export function gaugePoint(pct: number): { x: number; y: number } {
  const a = Math.PI - (Math.min(100, Math.max(0, pct)) / 100) * Math.PI;
  return { x: 120 + 90 * Math.cos(a), y: 125 - 90 * Math.sin(a) };
}
export const GAUGE_TICKS = Array.from({ length: 31 }, (_, i) => {
  const a = Math.PI - (i / 30) * Math.PI;
  const r2 = i % 5 === 0 ? 113 : 109;
  return { x1: 120 + 104 * Math.cos(a), y1: 125 - 104 * Math.sin(a), x2: 120 + r2 * Math.cos(a), y2: 125 - r2 * Math.sin(a), at: (i / 30) * 100 };
});
