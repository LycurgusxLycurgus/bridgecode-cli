#!/usr/bin/env bash
# Publishes a verified archive as a GitHub release. The release stays a draft
# until the uploaded asset downloads byte-identical, so no release is shown
# without its archive. Stable releases become the latest; prereleases never do.
# Usage: scripts/publish-release.sh <tag> <stable|prerelease> <notes-file> <archive>
set -euo pipefail
tag=$1 kind=$2 notes=$3 archive=$4
asset=$(basename "$archive")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
test -s "$archive"
test -s "$notes"
case "$kind" in
  stable) kind_flags=(--prerelease=false --latest) ;;
  prerelease) kind_flags=(--prerelease --latest=false) ;;
  *) echo "Unknown release kind: $kind" >&2; exit 1 ;;
esac

verify_asset() {
  rm -f "$work/$asset"
  gh release download "$tag" --pattern "$asset" --dir "$work"
  cmp "$archive" "$work/$asset"
}

if ! gh release view "$tag" >/dev/null 2>&1; then
  gh release create "$tag" --verify-tag --draft --title "Bridgecode ${tag#v}" --notes-file "$notes"
fi

if [ "$(gh release view "$tag" --json isDraft --jq .isDraft)" = true ]; then
  names=$(gh release view "$tag" --json assets --jq '.assets[].name')
  if ! grep -Fxq "$asset" <<< "$names"; then
    gh release upload "$tag" "$archive"
  fi
  verify_asset
  gh release edit "$tag" --draft=false --notes-file "$notes" "${kind_flags[@]}"
  published_now=true
else
  echo "Release $tag is already published; verifying it."
fi

want_prerelease=$([ "$kind" = prerelease ] && echo true || echo false)
test "$(gh release view "$tag" --json isDraft,isPrerelease --jq '"\(.isDraft) \(.isPrerelease)"')" = "false $want_prerelease"
verify_asset
if [ "$kind" = stable ] && [ "${published_now:-}" = true ]; then
  test "$(gh api "repos/{owner}/{repo}/releases/latest" --jq .tag_name)" = "$tag"
fi
echo "Published $kind release $tag with $asset"
