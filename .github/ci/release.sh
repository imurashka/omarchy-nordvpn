#!/bin/bash
# Tags HEAD v<version of manifest.json> and makes its GitHub release, when the
# version is higher than the highest v* tag. Run by .github/workflows/release.yml.
#   release.sh            the workflow's run (needs GH_TOKEN)
#   release.sh --check    only print what it would do
set -euo pipefail

version=$(jq -r .version manifest.json)
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "manifest.json: version '$version' is not X.Y.Z" >&2; exit 1; }
tag="v$version"
latest=$(git tag -l 'v*' --sort=-v:refname | head -n 1)

if [[ $tag == "$latest" ]] || git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
  echo "$tag is already released; nothing to do."
  exit 0
fi
if [[ -n $latest && $(printf '%s\n%s\n' "$latest" "$tag" | sort -V | tail -n 1) != "$tag" ]]; then
  echo "manifest.json: version $version is lower than the last release $latest" >&2
  exit 1
fi

echo "Releasing $tag (last release: ${latest:-none})."
[[ ${1:-} == --check ]] && exit 0
gh release create "$tag" --target "$(git rev-parse HEAD)" --title "$version" --generate-notes
