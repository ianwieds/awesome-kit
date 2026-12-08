#!/usr/bin/env bash
# Point a release's major tag (v2 for v2.0.3) at the release's commit, creating
# it at the first release of a new major. Run by .github/workflows/major-tag.yml.
set -euo pipefail

sha=$(gh api "repos/$GITHUB_REPOSITORY/commits/$TAG" -q .sha)
major="${TAG%%.*}"
# The singular git/ref route answers 404 for a missing tag; the plural one lists prefix matches.
if gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$major" > /dev/null 2>&1; then
  gh api --method PATCH "repos/$GITHUB_REPOSITORY/git/refs/tags/$major" -f sha="$sha" -F force=true > /dev/null
else
  gh api --method POST "repos/$GITHUB_REPOSITORY/git/refs" -f ref="refs/tags/$major" -f sha="$sha" > /dev/null
fi
echo "$major now points at $TAG ($sha)"
