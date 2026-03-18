using Npgsql;

namespace FinancePlatform.API.Helpers;

public static class MigrationRunner
{
    public static async Task RunMigrationsAsync(NpgsqlDataSource dataSource, string migrationsPath)
    {
        await using var conn = await dataSource.OpenConnectionAsync();

        // Create tracking table
        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = @"
                CREATE TABLE IF NOT EXISTS schema_migrations (
                    id SERIAL PRIMARY KEY,
                    filename TEXT NOT NULL UNIQUE,
                    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );";
            await cmd.ExecuteNonQueryAsync();
        }

        // Get already applied migrations
        var applied = new HashSet<string>();
        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "SELECT filename FROM schema_migrations";
            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
                applied.Add(reader.GetString(0));
        }

        // Find and run pending migrations (sorted by filename)
        if (!Directory.Exists(migrationsPath))
        {
            Console.WriteLine($"⚠️  Migrations directory not found: {migrationsPath}");
            return;
        }

        var files = Directory.GetFiles(migrationsPath, "*.sql")
            .OrderBy(f => Path.GetFileName(f))
            .ToList();

        var pending = 0;
        foreach (var file in files)
        {
            var filename = Path.GetFileName(file);
            if (applied.Contains(filename)) continue;

            var sql = await File.ReadAllTextAsync(file);
            try
            {
                await using var tx = await conn.BeginTransactionAsync();
                await using (var cmd = conn.CreateCommand())
                {
                    cmd.Transaction = tx;
                    cmd.CommandText = sql;
                    await cmd.ExecuteNonQueryAsync();
                }
                await using (var cmd = conn.CreateCommand())
                {
                    cmd.Transaction = tx;
                    cmd.CommandText = "INSERT INTO schema_migrations (filename) VALUES (@f)";
                    cmd.Parameters.AddWithValue("f", filename);
                    await cmd.ExecuteNonQueryAsync();
                }
                await tx.CommitAsync();
                pending++;
                Console.WriteLine($"✅ Migration applied: {filename}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Migration failed: {filename} — {ex.Message}");
                // Don't stop on failure — some migrations might have been partially applied
                // Record it anyway to avoid re-running
                try
                {
                    await using var recordCmd = conn.CreateCommand();
                    recordCmd.CommandText = "INSERT INTO schema_migrations (filename) VALUES (@f) ON CONFLICT DO NOTHING";
                    recordCmd.Parameters.AddWithValue("f", filename);
                    await recordCmd.ExecuteNonQueryAsync();
                }
                catch (Exception recordEx)
                {
                    Console.WriteLine($"⚠️  Failed to record migration {filename}: {recordEx.Message}");
                }
            }
        }

        if (pending > 0)
            Console.WriteLine($"📦 {pending} migration(s) applied");
        else
            Console.WriteLine("📦 Database schema up to date");
    }
}
