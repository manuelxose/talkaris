#!/bin/bash
# Activate a sealed release: backup, migrate, switch, restart, verify; switch back on failure.
# Invoke as root through `/usr/bin/env -i PATH=/usr/local/bin:/usr/bin /bin/bash <this script> ...`.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin
unset BASH_ENV ENV NODE_OPTIONS NODE_PATH LD_PRELOAD LD_LIBRARY_PATH

releases=/var/www/talkaris-releases
current="$releases/current"
backups=/var/backups/talkaris
api_env=/etc/tecnoria/chat-api.env
units=(tecnoria-chat-api.service tecnoria-chat-ingest.service tecnoria-chat-widget.service tecnoria-chat-portal.service)
health=(http://127.0.0.1:4101/health http://127.0.0.1:4103/health http://127.0.0.1:4102/embed.js)

trusted() {
  local check owner mode
  check="$(/usr/bin/realpath -e -- "$1")"
  while :; do
    owner="$(/usr/bin/stat -c '%u' "$check")" mode="$(/usr/bin/stat -c '%a' "$check")"
    if [ "$owner" != 0 ] || (( (8#$mode & 0022) != 0 )); then
      echo "Untrusted path: $check" >&2; return 1
    fi
    [ "$check" = / ] && break
    check="$(/usr/bin/dirname "$check")"
  done
}
script_dir="$(/usr/bin/dirname "$(/usr/bin/realpath -e "$0")")"
for path in /usr/bin /usr/local/bin "$script_dir/activate-release.sh" "$script_dir/check-release-processes.sh" "$script_dir/release-manifest.mjs" "$releases" "$api_env"; do trusted "$path"; done
for command in bash node systemctl pg_dump curl realpath readlink stat dirname basename ln mv mkdir chmod date grep cut seq sleep env id; do
  trusted "$(command -v "$command")"
done

if [ "$(id -u)" -ne 0 ] || [ "$#" -ne 2 ] || [[ ! "$2" =~ ^[0-9a-f]{64}$ ]]; then
  echo 'Usage: root activate-release.sh <sealed-release-directory> <verified-manifest-sha256>' >&2
  exit 1
fi
release="$(realpath -e "$1")" digest="$2"
[ "$(dirname "$release")" = "$releases" ] && [ "$(basename "$release")" != current ] || { echo "Release must be a direct child of $releases" >&2; exit 1; }
node "$script_dir/release-manifest.mjs" verify "$release" "$digest"
previous=""
[ -L "$current" ] && previous="$(readlink -f "$current")"
[ "$previous" != "$release" ] || { echo "Release is already active: $release" >&2; exit 1; }

# The URL stays out of process arguments; pg tools and the migrator read it from the environment.
database_url="$(grep -m1 '^DATABASE_URL=' "$api_env" | cut -d= -f2-)"
[ -n "$database_url" ] || { echo "DATABASE_URL missing in $api_env" >&2; exit 1; }

mkdir -p -m 700 "$backups"
backup="$backups/$(date -u +%Y%m%dT%H%M%SZ)-$(basename "$release").dump"
DATABASE_URL="$database_url" node -e '
  const u = new URL(process.env.DATABASE_URL);
  const env = { PATH: process.env.PATH, PGHOST: u.hostname, PGPORT: u.port || "5432", PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password), PGDATABASE: u.pathname.slice(1) };
  const r = require("child_process").spawnSync("pg_dump", ["--format=custom", "--file", process.argv[1]], { env, stdio: "inherit" });
  process.exit(r.status ?? 1);' "$backup"
chmod 600 "$backup"
echo "Database backup: $backup"

# A failed migration rolls back its own transaction; nothing has been switched yet.
(cd "$release" && env -i PATH="$PATH" DATABASE_URL="$database_url" node node_modules/tsx/dist/cli.mjs apps/chat-api/src/migrate.ts) \
  || { echo "Migration failed; services were not touched. Backup: $backup" >&2; exit 1; }

switch_to() {
  ln -sfn "$1" "$releases/.current.next"
  mv -Tf "$releases/.current.next" "$current"
  systemctl restart "${units[@]}"
}
verify() {
  local url attempt
  for url in "${health[@]}"; do
    for attempt in $(seq 1 30); do
      curl -fsS -o /dev/null --max-time 5 "$url" && continue 2
      sleep 2
    done
    echo "Health check failed: $url" >&2; return 1
  done
  /usr/bin/env -i PATH=/usr/local/bin:/usr/bin /bin/bash "$script_dir/check-release-processes.sh" "$1" "$2"
}

switch_to "$release"
if verify "$release" "$digest"; then
  echo "Activated $release (previous: ${previous:-none}; backup: $backup)"
  exit 0
fi
if [ -z "$previous" ]; then
  echo "Activation failed and there is no previous release to restore. Backup: $backup" >&2
  exit 1
fi
echo "Activation failed; switching back to $previous" >&2
switch_to "$previous"
for url in "${health[@]}"; do
  curl -fsS -o /dev/null --max-time 5 --retry 15 --retry-delay 2 --retry-all-errors "$url" \
    || { echo "Rollback health check failed: $url. Database migrations were not reverted; backup: $backup" >&2; exit 2; }
done
echo "Rolled back to $previous. Database migrations were not reverted; restore from $backup only if the previous release cannot run on the new schema." >&2
exit 1
