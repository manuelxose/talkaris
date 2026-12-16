import { Cron } from "croner";

// Standard five-field cron only (no seconds or nicknames), evaluated in an IANA timezone; null = invalid or never fires.
export function nextScheduleRun(cronExpr: string, timezone: string, from: Date = new Date()): Date | null {
  if (cronExpr.trim().split(/\s+/).length !== 5) return null;
  try {
    const cron = new Cron(cronExpr.trim(), { timezone, paused: true });
    const next = cron.nextRun(from);
    cron.stop();
    return next;
  } catch {
    return null;
  }
}
