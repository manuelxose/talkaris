-- M6.1: schedules run in an explicit IANA timezone; the API validates cron and timezone and stores next_run_at

ALTER TABLE ingestion_schedules
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'UTC';
