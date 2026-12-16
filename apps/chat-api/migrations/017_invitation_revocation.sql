-- M5.1: invitations can be revoked; only one open (not accepted, not revoked) invitation per email and workspace

ALTER TABLE invitations
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

DROP INDEX IF EXISTS idx_invitations_tenant_email;
CREATE UNIQUE INDEX idx_invitations_tenant_email ON invitations(tenant_id, email)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;
