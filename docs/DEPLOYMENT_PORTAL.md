# Talkaris deployment

## Goal

Publish the full product on `talkaris.com` with:

- `/` -> `apps/portal`
- `/api/*` -> `apps/chat-api`
- `/widget/*` -> `apps/widget`
- `www.talkaris.com/*` -> `301` to `https://talkaris.com$request_uri`

## Services

- `postgres`
- `chat-api`
- `widget`
- `portal`
- `ingest-worker`

## Internal ports

- `4101` -> `chat-api`
- `4102` -> `widget`
- `4103` -> `portal`

## Automated deploy (GitHub Actions)

Releases are immutable, attested builds of a `main` commit. Nothing is built on the server.

1. Run **Build attested release artifact** (`release-artifact.yml`) on `main` (manual). It builds
   the commit in CI, writes a manifest and attests manifest + archive.
2. When it succeeds, **Production deployment** (`deploy.yml`) starts. It can also be run by hand:
   leave `run_id` empty to deploy the latest successful main build, or give an older build's run id
   to roll back to it (while its artifact has not expired). It downloads the artifact and its attestation bundle, copies both over SSH, and on the server:
   - as `deploy`: `extract-release.py` verifies the attestation offline against the bundle (no GitHub token on the server) and extracts to `~/talkaris-staging/<sha>`;
   - as root (`sudo deploy-release.sh`): `seal-release.sh` copies it root-owned to
     `/var/www/talkaris-releases/<sha>`, the digest is taken from attestation verification, the bundle is kept in
     `/var/www/talkaris-releases/.bundles/<sha>.jsonl`, and `activate-release.sh` runs.
3. `activate-release.sh` (one at a time, under a lock): refuses a release built with another Node major than
   `/usr/bin/node` → `pg_dump` backup to `/var/backups/talkaris/` → migrations from the new release, run as
   `tecnoria` (a failure stops here, nothing switched) → atomic switch of
   `/var/www/talkaris-releases/current` → restart the four units → health of 4101, 4103, 4102 and
   `check-release-processes.sh`. If verification fails it switches back to the previous release and
   restarts. **Migrations are not reverted**; restore the backup only if the previous release cannot
   run on the new schema. After a successful activation it keeps the five most recent releases (plus the
   previous one) and deletes the rest with their bundles.

Manual rollback to an earlier sealed release, without GitHub:

```bash
sha=<previous-full-sha>
sudo /usr/local/lib/talkaris-release/deploy-release.sh /dev/null $sha /var/www/talkaris-releases/.bundles/$sha.jsonl
```

### One-time server setup

Done once by an operator; not automated.

1. Tools: `node` 22.23.2 at `/usr/bin/node`, `python3` ≥ 3.11.4 (tarfile `filter='data'`), `curl`, `gh` ≥ 2.49, util-linux `flock` and `/usr/sbin/runuser`, and `pg_dump` matching the server's PostgreSQL major.
2. No `gh auth login` is needed: attestations are verified offline from the bundle the workflow sends. Remove any GitHub token stored for root or deploy by an earlier setup.
3. `sudo install -d -o root -g root -m 755 /var/www/talkaris-releases /usr/local/lib/talkaris-release`, then from a reviewed commit:
   `sudo install -o root -g root -m 644 infra/{activate-release.sh,seal-release.sh,verify-release-attestation.sh,check-release-processes.sh,release-manifest.mjs,extract-release.py} /usr/local/lib/talkaris-release/` and
   `sudo install -o root -g root -m 755 infra/deploy-release.sh /usr/local/lib/talkaris-release/` (sudo runs it directly, so it must be executable).
   Reinstall them the same way when these scripts change.
4. `/etc/tecnoria/*.env` root-owned and not group/world writable. `CHAT_API_UPLOAD_DIR` must be an absolute path outside the releases (it defaults to `/tmp`).
5. `/etc/sudoers.d/90-deploy`: `deploy ALL=(root) NOPASSWD: /usr/local/lib/talkaris-release/deploy-release.sh`. Remove the old entries for `deploy-chat.sh` and `deploy-talkaris-portal.sh`.
6. Install `infra/systemd/*.service` and `systemctl daemon-reload`. Do not restart: the units now run from `current`, which the first activation creates.
7. Repository secret `DEPLOY_SSH_KNOWN_HOSTS` with the server's host key, checked out of band. Optionally add required reviewers to the `production` environment.
8. If the production database has no migration ledger yet, the first activation stops at migrations by design. Baseline it manually after a verified backup (see `docs/OPERATIONS.md`), then deploy again.
9. The old checkout in `/var/www/talkaris` is no longer used by the units. Keep it until the first activation is verified.

Config real del servidor versionada en `infra/`: nginx (`talkaris.conf`), systemd
(`tecnoria-chat-*.service`) y binarios de operacion (`infra/bin/`).

## Required env

### `apps/chat-api/.env`

- `COOKIE_NAME`
- `JWT_SECRET`
- `PORTAL_PUBLIC_URL`
- `PASSWORD_RESET_TTL_MINUTES`
- `SESSION_TTL_HOURS`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`

### `apps/portal/.env`

- `PORT`
- `API_INTERNAL_URL`
- `WIDGET_INTERNAL_URL`
- `PORTAL_PUBLIC_URL`
- `CANONICAL_HOST`

## Docker Compose reference

```bash
cd infra
cp ../apps/portal/.env.example ../apps/portal/.env
cp ../apps/chat-api/.env.example ../apps/chat-api/.env
docker compose up -d --build postgres chat-api widget portal ingest-worker
```

## Nginx reference

Use `infra/nginx/talkaris.conf.example` as the public reverse-proxy template.

## Cloudflare cutover

```bash
CF_API_TOKEN=... \
CF_ZONE_NAME=talkaris.com \
CF_ORIGIN_IPV4=109.123.248.164 \
CF_SSL_MODE=strict \
bash infra/cloudflare-cutover.sh
```

The script:

- verifies Cloudflare auth,
- resolves the `zone_id`,
- upserts proxied `A` records for apex and `www`,
- sets SSL mode to `strict`,
- purges cache.

## Mandatory smoke checks

```bash
curl -I https://talkaris.com
curl -I https://www.talkaris.com
curl https://talkaris.com/robots.txt
curl https://talkaris.com/sitemap.xml
curl https://talkaris.com/api/health
curl -I https://talkaris.com/widget/embed.js
curl -I https://talkaris.com/login
curl -I https://talkaris.com/app
curl -I https://talkaris.com/admin
```

## Pending items

- Validate SMTP delivery for `hello@talkaris.com`.
- Provision MX/SPF/DKIM/DMARC with the final mail provider.
- Verify the final origin certificate before DNS cutover.

## Recommended next step

Run these checks first on staging, then repeat them immediately after the Cloudflare DNS switch for the live Talkaris domain.
