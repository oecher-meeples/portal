#!/usr/bin/env bash
# Berechnet aus dem höchsten SemVer-Tag die nächste Version.
# Aufruf: next-version.sh <major|minor|patch>
# Gibt `tag=` und `previous=` im Format von $GITHUB_OUTPUT aus.
set -euo pipefail

LAST=$(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' | sort -V | tail -n 1)
LAST=${LAST:-v0.0.0}
IFS=. read -r MAJOR MINOR PATCH <<< "${LAST#v}"
case "$1" in
  major) MAJOR=$((MAJOR+1)); MINOR=0; PATCH=0 ;;
  minor) MINOR=$((MINOR+1)); PATCH=0 ;;
  patch) PATCH=$((PATCH+1)) ;;
  *) echo "::error::Unbekannter Versionssprung '$1'." >&2; exit 1 ;;
esac
echo "tag=v$MAJOR.$MINOR.$PATCH"
echo "previous=$LAST"
