#!/bin/bash
# Quick deploy script - creates PR, merges it, and triggers Railway deploy
# Usage: ./deploy.sh <GITHUB_TOKEN>

set -e

TOKEN="$1"
if [ -z "$TOKEN" ]; then
  echo "Usage: ./deploy.sh <YOUR_GITHUB_TOKEN>"
  echo ""
  echo "Get a token at: https://github.com/settings/tokens/new"
  echo "Select 'repo' scope, then run this script with the token."
  exit 1
fi

REPO="Leblepito/uAlgoTrade"
HEAD="claude/explain-codebase-mm350n9103cztcyz-sAzvG"
BASE="main"
API="https://api.github.com"

echo "=== Step 1: Creating PR ==="
PR_RESPONSE=$(curl -s -X POST "$API/repos/$REPO/pulls" \
  -H "Authorization: token $TOKEN" \
  -H "Accept: application/vnd.github.v3+json" \
  -d '{
    "title": "feat: comprehensive UI/UX improvements and codebase optimization",
    "head": "'"$HEAD"'",
    "base": "'"$BASE"'",
    "body": "## Summary\n- UI Component Library with design tokens and reusable components\n- Landing page enhancements with animations\n- Performance: code splitting, loading skeletons, SWR data fetching\n- Accessibility improvements and keyboard shortcuts\n- Bug fixes: local fonts, CSS transitions\n- Codebase cleanup and optimization\n\n## Changes\n85 files changed, 12 commits"
  }')

PR_NUMBER=$(echo "$PR_RESPONSE" | grep -o '"number":[0-9]*' | head -1 | cut -d: -f2)
PR_URL=$(echo "$PR_RESPONSE" | grep -o '"html_url":"[^"]*pull[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$PR_NUMBER" ]; then
  echo "Error creating PR:"
  echo "$PR_RESPONSE" | head -20
  exit 1
fi

echo "PR created: $PR_URL"

echo ""
echo "=== Step 2: Merging PR #$PR_NUMBER ==="
MERGE_RESPONSE=$(curl -s -X PUT "$API/repos/$REPO/pulls/$PR_NUMBER/merge" \
  -H "Authorization: token $TOKEN" \
  -H "Accept: application/vnd.github.v3+json" \
  -d '{"merge_method": "merge"}')

MERGED=$(echo "$MERGE_RESPONSE" | grep -o '"merged":true')
if [ -z "$MERGED" ]; then
  echo "Error merging PR:"
  echo "$MERGE_RESPONSE" | head -20
  exit 1
fi

echo "PR #$PR_NUMBER merged successfully!"
echo ""
echo "=== Done! ==="
echo "Railway should auto-deploy from 'main' branch."
echo "Check your Railway dashboard for deployment status."
