import assert from "node:assert/strict";
import test from "node:test";
import { jobOutcome } from "./job-outcome.js";

const base = { discovered: 2, fetched: 0, processed: 0, skipped: 0, failedUrls: [] as string[] };

test("jobOutcome separates failed, partial, unchanged and success", () => {
  assert.equal(jobOutcome({ ...base, failedUrls: ["a", "b"] }), "failed");
  assert.equal(jobOutcome({ ...base, processed: 1, failedUrls: ["b"] }), "partial");
  assert.equal(jobOutcome({ ...base, skipped: 1, failedUrls: ["b"] }), "partial");
  assert.equal(jobOutcome({ ...base, skipped: 2 }), "unchanged");
  assert.equal(jobOutcome({ ...base, discovered: 0 }), "unchanged");
  assert.equal(jobOutcome({ ...base, processed: 2 }), "success");
});
