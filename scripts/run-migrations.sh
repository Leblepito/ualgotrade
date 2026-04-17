#!/usr/bin/env bash
# =============================================================================
# run-migrations.sh — Execute PostgreSQL migrations in order
# =============================================================================
set -euo pipefail

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-ukeytr}"
DB_USER="${DB_USER:-postgres}"

MIGRATION_DIR="$(cd "$(dirname "$0")/../database/postgres" && pwd)"

echo "=== uKeyTr Database Migration ==="
echo "Host: $DB_HOST:$DB_PORT"
echo "Database: $DB_NAME"
echo "Migration dir: $MIGRATION_DIR"
echo ""

# Pre-flight: verify database connectivity
if ! PGPASSWORD="${DB_PASSWORD:-}" psql \
    -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
    -c "SELECT 1" -q 2>/dev/null; then
  echo "ERROR: Cannot connect to database at $DB_HOST:$DB_PORT/$DB_NAME"
  exit 1
fi

# Find and sort all .sql files numerically
applied=0
failed=0
for sql_file in "$MIGRATION_DIR"/*.sql; do
  [ -f "$sql_file" ] || continue
  filename=$(basename "$sql_file")
  echo "Running: $filename"
  if PGPASSWORD="${DB_PASSWORD:-}" psql \
    -h "$DB_HOST" \
    -p "$DB_PORT" \
    -U "$DB_USER" \
    -d "$DB_NAME" \
    -f "$sql_file" \
    --set ON_ERROR_STOP=on \
    -q; then
    echo "  $filename applied"
    ((applied++))
  else
    echo "  FAILED: $filename"
    ((failed++))
    echo "Stopping migration due to error."
    exit 1
  fi
done

echo ""
echo "=== Migration complete: $applied applied, $failed failed ==="
