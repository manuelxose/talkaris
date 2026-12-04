#!/bin/bash
# Activation and rollback with fake systemctl/pg_dump/curl; run only through release-privileged-tests.ps1.
set -euo pipefail
source "$(dirname "$0")/test-container-guard.sh"
releases=/var/www/talkaris-releases
for path in "$releases" /etc/tecnoria /var/backups/talkaris /usr/local/bin/systemctl /usr/local/bin/pg_dump /usr/local/bin/curl /usr/local/bin/sleep; do
  [ ! -e "$path" ] && [ ! -L "$path" ] || { echo "test requires an unused $path" >&2; exit 1; }
done
tools="$(mktemp -d /opt/talkaris-activate-test.XXXXXXXX)"
state="$(mktemp -d /tmp/talkaris-activate-state.XXXXXXXX)"
node_link=0
cleanup() {
  for pidfile in "$state"/*.pid; do [ -f "$pidfile" ] && kill "$(cat "$pidfile")" 2>/dev/null || true; done
  rm -rf "$tools" "$state" "$releases" /etc/tecnoria /var/backups/talkaris /usr/local/bin/systemctl /usr/local/bin/pg_dump /usr/local/bin/curl /usr/local/bin/sleep
  if [ "$node_link" = 1 ]; then rm /usr/bin/node; fi
}
trap cleanup EXIT
if [ ! -e /usr/bin/node ] && [ ! -L /usr/bin/node ]; then ln -s "$(command -v node)" /usr/bin/node; node_link=1; fi
mkdir -m 755 -p "$releases" /etc/tecnoria
printf '%s\n' 'PORT=4101' 'DATABASE_URL=postgres://talkaris:p%40ss@db.internal:5433/talkaris' > /etc/tecnoria/chat-api.env
chmod 600 /etc/tecnoria/chat-api.env
for file in activate-release.sh check-release-processes.sh release-manifest.mjs; do
  cp "$(dirname "$0")/$file" "$tools/$file"; chmod 644 "$tools/$file"
done

cat > /usr/local/bin/systemctl <<EOF
#!/bin/bash
state="$state"
EOF
cat >> /usr/local/bin/systemctl <<'EOF'
app_of() { case "$1" in tecnoria-chat-api.service) echo "chat-api dist/main.js" ;; tecnoria-chat-ingest.service) echo "ingest-worker dist/main.js" ;;
  tecnoria-chat-widget.service) echo "widget server.mjs" ;; tecnoria-chat-portal.service) echo "portal dist/portal/server/server.mjs" ;; *) exit 1 ;; esac; }
case "$1" in
  restart) shift; echo "$*" >> "$state/restarts"
    for unit in "$@"; do
      read -r app entry <<< "$(app_of "$unit")"
      [ -f "$state/$unit.pid" ] && kill "$(cat "$state/$unit.pid")" 2>/dev/null || true
      (cd "/var/www/talkaris-releases/current/apps/$app" && exec node "$entry") >/dev/null 2>&1 &
      echo $! > "$state/$unit.pid"
      for _ in $(seq 1 50); do [ "$(readlink -f /proc/$!/exe)" = "$(readlink -f /usr/bin/node)" ] && break; /usr/bin/sleep 0.1; done
    done ;;
  show) cat "$state/$2.pid" ;;
  is-active) kill -0 "$(cat "$state/$3.pid")" ;;
  *) exit 1 ;;
esac
EOF
cat > /usr/local/bin/pg_dump <<'EOF'
#!/bin/bash
[ "$PGHOST" = db.internal ] && [ "$PGPORT" = 5433 ] && [ "$PGUSER" = talkaris ] && [ "$PGPASSWORD" = 'p@ss' ] && [ "$PGDATABASE" = talkaris ] || exit 3
[ "$1" = --format=custom ] && [ "$2" = --file ] && echo synthetic-dump > "$3"
EOF
cat > /usr/local/bin/curl <<'EOF'
#!/bin/bash
[ ! -e /var/www/talkaris-releases/current/HEALTH_FAIL ]
EOF
printf '#!/bin/bash\nexit 0\n' > /usr/local/bin/sleep
chmod 755 /usr/local/bin/systemctl /usr/local/bin/pg_dump /usr/local/bin/curl /usr/local/bin/sleep

make_release() {
  local dir="$releases/$1"
  mkdir -p "$dir/apps/chat-api/dist" "$dir/apps/chat-api/src" "$dir/apps/ingest-worker/dist" "$dir/apps/widget" "$dir/apps/portal/dist/portal/server" "$dir/node_modules/tsx/dist"
  for file in apps/chat-api/dist/main.js apps/ingest-worker/dist/main.js apps/widget/server.mjs apps/portal/dist/portal/server/server.mjs; do
    printf 'setInterval(() => {}, 1000);\n' > "$dir/$file"
  done
  : > "$dir/apps/chat-api/src/migrate.ts"
  mkdir -p "$dir/apps/chat-api/migrations" && printf '%s\n' 'SELECT 1;' > "$dir/apps/chat-api/migrations/001_test.sql"
  cat > "$dir/node_modules/tsx/dist/cli.mjs" <<EOF
import { appendFileSync, existsSync } from "node:fs";
if (!process.env.DATABASE_URL?.includes("db.internal") || existsSync("MIGRATE_FAIL")) process.exit(1);
appendFileSync("$state/migrations", process.cwd() + "\\n");
EOF
  shift
  for marker in "$@"; do : > "$dir/$marker"; done
  chmod -R go-w "$dir"
  node "$tools/release-manifest.mjs" create "$dir" "$(printf '%040d' 1)" "$(printf '%040d' 2)"
}
activate() { BASH_ENV="$state/bash-env" /usr/bin/env -i PATH=/usr/local/bin:/usr/bin /bin/bash "$tools/activate-release.sh" "$@"; }
printf 'touch "%s"\n' "$state/injected" > "$state/bash-env"
fails() { if "$@" > "$state/out" 2>&1; then echo "Expected failure: $*" >&2; cat "$state/out" >&2; exit 1; fi; }

d1="$(make_release r1)"
activate "$releases/r1" "$d1" > "$state/out"
[ "$(readlink -f "$releases/current")" = "$releases/r1" ]
grep -q 'Activated .*/r1 (previous: none' "$state/out"
backup="$(ls /var/backups/talkaris/*-r1.dump)"
[ "$(stat -c %a "$backup")" = 600 ] && [ "$(cat "$backup")" = synthetic-dump ]
[ "$(tail -1 "$state/migrations")" = "$releases/r1" ]
[ ! -e "$state/injected" ]

d2="$(make_release r2)"
activate "$releases/r2" "$d2" > "$state/out"
[ "$(readlink -f "$releases/current")" = "$releases/r2" ]
grep -q "previous: $releases/r1" "$state/out"
[ "$(readlink -f "/proc/$(cat "$state/tecnoria-chat-api.service.pid")/cwd")" = "$releases/r2/apps/chat-api" ]

fails activate "$releases/r2" "$d2"
grep -q 'already active' "$state/out"

d3="$(make_release r3 HEALTH_FAIL)"
fails activate "$releases/r3" "$d3"
grep -q "Rolled back to $releases/r2" "$state/out"
[ "$(readlink -f "$releases/current")" = "$releases/r2" ]
[ "$(readlink -f "/proc/$(cat "$state/tecnoria-chat-portal.service.pid")/cwd")" = "$releases/r2/apps/portal" ]

restarts_before="$(wc -l < "$state/restarts")"
d4="$(make_release r4 MIGRATE_FAIL)"
fails activate "$releases/r4" "$d4"
grep -q 'Migration failed; services were not touched' "$state/out"
[ "$(readlink -f "$releases/current")" = "$releases/r2" ] && [ "$(wc -l < "$state/restarts")" = "$restarts_before" ]

d5="$(make_release r5)"
fails activate "$releases/r5" "$(printf '%064d' 0)"
[ "$(readlink -f "$releases/current")" = "$releases/r2" ] && [ "$(wc -l < "$state/restarts")" = "$restarts_before" ]

mkdir -p /opt/talkaris-outside-release && chmod 755 /opt/talkaris-outside-release
fails activate /opt/talkaris-outside-release "$d5"
grep -q 'direct child' "$state/out"
rmdir /opt/talkaris-outside-release

echo 'activate-release tests passed'
