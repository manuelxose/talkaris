export type JobSummary = { discovered: number; fetched: number; processed: number; skipped: number; failedUrls: string[] };
export type JobOutcome = "success" | "partial" | "failed" | "unchanged";

/** M3.3: a job where every URL failed is a failure, not a success; partial and no-change runs are named as such. */
export function jobOutcome(summary: JobSummary): JobOutcome {
  const failed = summary.failedUrls.length;
  const succeeded = summary.processed + summary.skipped;
  if (failed > 0 && succeeded === 0) return "failed";
  if (failed > 0) return "partial";
  if (summary.processed === 0) return "unchanged";
  return "success";
}
