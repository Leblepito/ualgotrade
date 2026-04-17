#!/bin/bash
# Quick deploy script - creates PR, merges it, and triggers Railway deploy
# Usage: ./deploy.sh <GITHUB_TOKEN> [BRANCH]
#
# BRANCH defaults to the current git branch.
# Get a token at: https://github.com/settings/tokens/new (select 'repo' scope)

set -e

TOKEN="$1"
if [ -z "$TOKEN" ]; then
  echo "Usage: ./deploy.sh <YOUR_GITHUB_TOKEN> [BRANCH]"
  echo ""
  echo "Get a token at: https://github.com/settings/tokens/new"
  echo "Select 'repo' scope, then run this script with the token."
  exit 1
fi

REPO="Leblepito/u2Algo"
HEAD="${2:-$(git rev-parse --abbrev-ref HEAD)}"
BASE="main"
API="https://api.github.com"

if [ "$HEAD" = "$BASE" ]; then
  echo "Already on $BASE — nothing to merge."
  exit 0
fi

echo "=== Step 1: Creating PR ($HEAD → $BASE) ==="
PR_RESPONSE=$(curl -s -X POST "$API/repos/$REPO/pulls" \
  -H "Authorization: token $TOKEN" \
  -H "Accept: application/vnd.github.v3+json" \
  -d '{
    "title": "deploy: merge '"$HEAD"' into main",
    "head": "'"$HEAD"'",
    "base": "'"$BASE"'",
    "body": "Auto-deploy via deploy.sh"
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
