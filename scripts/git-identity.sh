#!/usr/bin/env bash
# Make every commit in this clone Jason Colapietro's.
#
#   bash scripts/git-identity.sh
#
# .claude/settings.json runs this from its SessionStart hook, in sessions where
# hooks fire; a human clone runs it once by hand.
# Cloud containers set a global git identity of "Claude <noreply@anthropic.com>"
# and sign with a key registered to that address; this overrides both for this
# repo only (repo-local config wins over ~/.gitconfig):
#
#   - author and committer become Jason Colapietro's GitHub noreply address
#   - commit signing is off here, since the container's key belongs to
#     noreply@anthropic.com and GitHub would mark Jason's commits Unverified
#
# Safe to run any number of times. Does nothing outside a git checkout.
set -euo pipefail

cd "$(dirname "$0")/.."
git rev-parse --git-dir >/dev/null 2>&1 || exit 0

git config user.name "Jason Colapietro"
git config user.email "55137770+JasonColapietro@users.noreply.github.com"
git config commit.gpgsign false

# Older clones still point at the commit-msg hook that used to live here.
if [ "$(git config --local --get core.hooksPath || true)" = "scripts/git-hooks" ]; then
  git config --local --unset core.hooksPath
fi
