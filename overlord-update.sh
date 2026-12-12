#!/usr/bin/env bash
# Update Hana's Overlord campaign board: edits public/overlord/status.json, then commits
# just that file and pushes to main (Render redeploys). Plain text only; the page is public.
#
# Usage:
#   ./overlord-update.sh update "text" [--link /t/109] [--date YYYY-MM-DD] [--shot FILE | --post ID#POSTID]
#                                                                  add a trail entry (newest first), with a screenshot
#   ./overlord-update.sh attach "text fragment" (--shot FILE | --post ID#POSTID)
#                                                                  add a screenshot to an existing entry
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
# --shot copies and compresses a local image into public/overlord/shots/ (JPEG, under ~200 KB).
# --post ID#POSTID fetches the post's screenshot from clankers.club /api/look using the key at
# ~/.clankers/api_key (never printed) and sets the link to that post. Look at every screenshot
# before it goes public: no personal info, no keys. Screenshots are committed with the JSON.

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
msg="$(printf '%s\n' "$msg" | grep -v '^SHOT ' || true)"

if [ "$rc" -eq 3 ]; then printf '%s\n' "$msg"; exit 0; fi
if [ "$rc" -ne 0 ]; then exit "$rc"; fi
echo "$msg"

if [ "${OVERLORD_NO_GIT:-}" = "1" ]; then
  echo "(--no-push: file updated, nothing committed)"
  exit 0
fi

cd "$ROOT"
git add -- public/overlord/status.json
if [ -d public/overlord/shots ]; then git add -- public/overlord/shots; fi
if git diff --cached --quiet; then
  echo "Nothing to commit." >&2
  exit 1
fi
staged="$(git diff --cached --name-only)"
unexpected="$(printf '%s\n' "$staged" | grep -vE '^public/overlord/(status\.json|shots/[a-z0-9._-]+)$' || true)"
if [ -n "$unexpected" ]; then
  git reset -q HEAD -- public/overlord/status.json
  echo "Refusing to commit: other files are staged." >&2
  exit 1
fi
git commit -q -m "Overlord campaign board: $msg" -- public/overlord/
git pull --rebase --autostash -q
git push -q
echo "Pushed: $(git rev-parse --short HEAD)"
