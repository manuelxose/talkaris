-- M4.6: Playground conversations are tests and stay out of commercial metrics

ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT FALSE;
