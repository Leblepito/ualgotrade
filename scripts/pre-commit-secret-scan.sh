#!/bin/bash
# Pre-commit hook: block commits containing secrets

PATTERNS=(
    'AKIA[0-9A-Z]{16}'
    'sk-[a-zA-Z0-9]{20,}'
    'sk-ant-[a-zA-Z0-9-]+'
    '-----BEGIN.*PRIVATE KEY-----'
    'ghp_[a-zA-Z0-9]{36}'
)

STAGED=$(git diff --cached --name-only --diff-filter=ACM)

for file in $STAGED; do
    [[ "$file" == *.example ]] && continue
    [[ "$file" == *.md ]] && continue

    if [[ "$file" == .env* && "$file" != *.example ]]; then
        echo "BLOCKED: $file — .env files should not be committed"
        exit 1
    fi

    for pattern in "${PATTERNS[@]}"; do
        if git diff --cached -- "$file" | grep -qP "$pattern"; then
            echo "BLOCKED: Potential secret in $file matching pattern: $pattern"
            exit 1
        fi
    done
done

echo "Secret scan passed."
exit 0
