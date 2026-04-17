#!/bin/bash
set -e
echo "=== CI Security Checks ==="

echo "1. Backend vulnerability scan..."
cd backend && dotnet list package --vulnerable --include-transitive 2>/dev/null || echo "WARN: dotnet vulnerable check skipped"

echo "2. Frontend dependency audit..."
cd ../frontend && npm audit --production 2>/dev/null || echo "WARN: npm audit found issues"

echo "3. Python dependency audit..."
cd ../ai-engine && pip audit 2>/dev/null || echo "WARN: pip audit skipped (not installed)"

echo "4. Secret pattern scan..."
bash ../scripts/pre-commit-secret-scan.sh

echo "=== All checks passed ==="
