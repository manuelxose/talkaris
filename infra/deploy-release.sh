#!/bin/bash
# Root entry for CI deploys (sudoers): seal a verified staged release, then activate it with rollback.
# Install root-owned in /usr/local/lib/talkaris-release with the scripts it calls.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin
unset BASH_ENV ENV NODE_OPTIONS NODE_PATH LD_PRELOAD LD_LIBRARY_PATH

if [ "$(id -u)" -ne 0 ] || [ "$#" -ne 2 ] || [[ ! "$2" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Usage: root deploy-release.sh <staged-release-directory> <full-commit-sha>' >&2
  exit 1
fi
script_dir="$(dirname "$(realpath -e "$0")")"
sealed="/var/www/talkaris-releases/$2"
# Re-running a deploy for a commit that was already sealed skips straight to activation.
[ -d "$sealed" ] || /usr/bin/env -i PATH="$PATH" HOME=/root /bin/bash "$script_dir/seal-release.sh" "$1" "$sealed" "$2"
# The digest comes from attestation verification, never from the release's own claim.
digest="$(/usr/bin/env -i PATH="$PATH" HOME=/root /bin/bash "$script_dir/verify-release-attestation.sh" "$sealed/manifest.json" "$2")"
exec /usr/bin/env -i PATH="$PATH" /bin/bash "$script_dir/activate-release.sh" "$sealed" "$digest"
