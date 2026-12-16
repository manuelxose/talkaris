import assert from "node:assert/strict";
import test from "node:test";
import { nextScheduleRun } from "@tecnoria-chat/core";

test("nextScheduleRun plans in the schedule's timezone and refuses crons that never run", () => {
  const from = new Date("2026-03-28T12:00:00Z");
  // 02:00 Madrid is 01:00Z in winter; the DST change on 29 March skips 02:00, so the next run is on the 30th at 00:00Z.
  assert.equal(nextScheduleRun("0 2 * * *", "Europe/Madrid", new Date("2026-01-10T12:00:00Z"))?.toISOString(), "2026-01-11T01:00:00.000Z");
  assert.equal(nextScheduleRun("0 3 * * *", "Europe/Madrid", from)?.toISOString(), "2026-03-29T01:00:00.000Z");
  assert.equal(nextScheduleRun("0 * * * *", "UTC", from)?.toISOString(), "2026-03-28T13:00:00.000Z");
  // A schedule overdue for days is planned once from now, not from its old due time.
  assert.equal(nextScheduleRun("0 * * * *", "UTC", new Date("2026-03-31T09:30:00Z"))?.toISOString(), "2026-03-31T10:00:00.000Z");
  for (const cron of ["* * * * * *", "@daily", "61 * * * *", "0 2 30 2 *", "0 2 * *", "nope"]) assert.equal(nextScheduleRun(cron, "UTC", from), null, cron);
  assert.equal(nextScheduleRun("0 2 * * *", "Mars/Base", from), null);
});
