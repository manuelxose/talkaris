#!/bin/bash
# Root entry for CI deploys (sudoers): seal a verified staged release, then activate it with rollback.
# Install root-owned in /usr/local/lib/talkaris-release with the scripts it calls.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin
unset BASH_ENV ENV NODE_OPTIONS NODE_PATH LD_PRELOAD LD_LIBRARY_PATH

if [ "$(id -u)" -ne 0 ] || [ "$#" -ne 3 ] || [[ ! "$2" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Usage: root deploy-release.sh <staged-release-directory> <full-commit-sha> <attestation-bundle.jsonl>' >&2
  exit 1
fi
script_dir="$(dirname "$(realpath -e "$0")")"
releases=/var/www/talkaris-releases
sealed="$releases/$2"
private="$(mktemp -d)"
trap 'rm -rf -- "$private"' EXIT
# The bundle comes from the deploy user: copy it, never follow a link, and keep it bounded.
[ -f "$3" ] && [ ! -L "$3" ] || { echo 'Attestation bundle must be a regular file' >&2; exit 1; }
head -c 10485760 -- "$3" > "$private/bundle.jsonl"
# Re-running a deploy for a commit that was already sealed skips straight to activation.
[ -d "$sealed" ] || /usr/bin/env -i PATH="$PATH" HOME=/root /bin/bash "$script_dir/seal-release.sh" "$1" "$sealed" "$2" "$private/bundle.jsonl"
# The digest comes from attestation verification, never from the release's own claim.
digest="$(/usr/bin/env -i PATH="$PATH" HOME=/root /bin/bash "$script_dir/verify-release-attestation.sh" "$sealed/manifest.json" "$2" "$private/bundle.jsonl")"
# Kept so a sealed release can be reactivated later without GitHub.
mkdir -p -m 700 "$releases/.bundles"
cp -- "$private/bundle.jsonl" "$releases/.bundles/$2.jsonl"
/usr/bin/env -i PATH="$PATH" /bin/bash "$script_dir/activate-release.sh" "$sealed" "$digest"
