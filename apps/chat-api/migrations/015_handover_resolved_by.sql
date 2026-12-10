-- M4.3: record who closed a handover (claimed_by already records who took it)

ALTER TABLE handover_events
  ADD COLUMN IF NOT EXISTS resolved_by UUID REFERENCES users(id) ON DELETE SET NULL;
