---
name: u2algo-db-migrate
description: Create and manage PostgreSQL database migrations for u2Algo. Reads existing migrations, generates new numbered migration files, validates SQL syntax.
disable-model-invocation: true
---

# u2Algo Database Migration

Create and manage PostgreSQL migrations in `database/postgres/`.

## Trigger

User says: "migration olustur", "new migration", "db migrate", "tablo ekle", "add table", "schema change"

## Workflow

### Step 1: Check Current State

```bash
ls database/postgres/ | sort -V | tail -10
```

Identify the latest migration number.

### Step 2: Understand the Change

Ask user (if not clear):
- What table/column to add/modify/remove?
- Any foreign keys or constraints?
- Any data migration needed?

### Step 3: Generate Migration

Create file: `database/postgres/NNN_description.sql`

Where NNN is the next sequential number.

### Migration Rules

- Always use `IF NOT EXISTS` for CREATE TABLE
- Always use `IF EXISTS` for DROP
- Include both UP and DOWN in comments
- Use explicit column types (never `serial` — use `BIGINT GENERATED ALWAYS AS IDENTITY`)
- All timestamps: `TIMESTAMPTZ DEFAULT NOW()`
- All text: `VARCHAR(n)` with explicit length, or `TEXT` for unlimited
- Foreign keys: always `ON DELETE CASCADE` or `ON DELETE SET NULL` (specify)
- Indexes: create for any column used in WHERE/JOIN
- Add comment header with date and description

### Template

```sql
-- Migration NNN: Description
-- Date: YYYY-MM-DD
-- Author: u2Algo

-- UP
CREATE TABLE IF NOT EXISTS table_name (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_table_column ON table_name(column);

-- DOWN (reference only)
-- DROP TABLE IF EXISTS table_name;
```
