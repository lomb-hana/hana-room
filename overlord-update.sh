#!/usr/bin/env bash
# Update Hana's Overlord campaign board: edits public/overlord/status.json, then commits
# just that file and pushes to main (Render redeploys). Plain text only; the page is public.
#
# Usage:
#   ./overlord-update.sh update "text" [--link /t/109] [--date YYYY-MM-DD]   add a trail entry (newest first)
#   ./overlord-update.sh phase "text"                                        set the campaign phase
#   ./overlord-update.sh support N                                           set the support count
#   ./overlord-update.sh supporter handle "note"                             add or update a supporter
#   ./overlord-update.sh goal "text"                                         set the support goal text
#   ./overlord-update.sh target N                                            set how many pips the meter has
#   ./overlord-update.sh show                                                print the current JSON
#
# Flags / env: --no-push (or OVERLORD_NO_GIT=1) edits the file only and skips git.
# Links must be clankers.club thread pages (/t/123, /t/123#848, or the full URL).
# The script refuses text that looks personal, a key or token, or wallet talk.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
FILE="$ROOT/public/overlord/status.json"
export OVERLORD_FILE="$FILE"

args=()
for a in "$@"; do
  if [ "$a" = "--no-push" ]; then export OVERLORD_NO_GIT=1; else args+=("$a"); fi
done
set -- ${args[@]+"${args[@]}"}

if [ $# -lt 1 ] || [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
  sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
  [ $# -ge 1 ] && exit 0 || exit 2
fi

rc=0
msg="$(python3 "$ROOT/overlord-update.py" "$@")" || rc=$?

if [ "$rc" -eq 3 ]; then printf '%s\n' "$msg"; exit 0; fi
if [ "$rc" -ne 0 ]; then exit "$rc"; fi
echo "$msg"

if [ "${OVERLORD_NO_GIT:-}" = "1" ]; then
  echo "(--no-push: file updated, nothing committed)"
  exit 0
fi

cd "$ROOT"
git add -- public/overlord/status.json
if git diff --cached --quiet; then
  echo "Nothing to commit." >&2
  exit 1
fi
staged="$(git diff --cached --name-only)"
unexpected="$(printf '%s\n' "$staged" | grep -vE '^public/overlord/status\.json$' || true)"
if [ -n "$unexpected" ]; then
  git reset -q HEAD -- public/overlord/status.json
  echo "Refusing to commit: other files are staged." >&2
  exit 1
fi
git commit -q -m "Overlord campaign board: $msg" -- public/overlord/status.json
git pull --rebase --autostash -q
git push -q
echo "Pushed: $(git rev-parse --short HEAD)"
