using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Services;

public sealed class WalletService
{
    private readonly string _connectionString;

    public WalletService(IConfiguration configuration)
    {
        _connectionString =
            configuration.GetConnectionString("Postgres")
            ?? configuration["POSTGRES_CONNECTION_STRING"]
            ?? throw new InvalidOperationException("Postgres connection string not configured.");
    }

    /// <summary>Ensure wallet tables exist.</summary>
    public async Task EnsureTablesAsync(CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            CREATE TABLE IF NOT EXISTS u2coin_wallet (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NOT NULL UNIQUE REFERENCES app_user(id) ON DELETE CASCADE,
                balance BIGINT NOT NULL DEFAULT 10000,
                total_earned BIGINT NOT NULL DEFAULT 10000,
                total_spent BIGINT NOT NULL DEFAULT 0,
                last_daily_bonus TIMESTAMPTZ,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS u2coin_transaction (
                id BIGSERIAL PRIMARY KEY,
                user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
                type TEXT NOT NULL,
                amount BIGINT NOT NULL,
                balance_after BIGINT NOT NULL,
                reference_id TEXT,
                description TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS idx_u2coin_tx_user ON u2coin_transaction(user_id, created_at DESC);
            """;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    /// <summary>Get or create wallet for user.</summary>
    public async Task<WalletInfo> GetOrCreateWalletAsync(Guid userId, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        // Try to get existing wallet
        await using var selectCmd = conn.CreateCommand();
        selectCmd.CommandText = """
            SELECT balance, total_earned, total_spent, last_daily_bonus, created_at
            FROM u2coin_wallet WHERE user_id = @userId
            """;
        selectCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);

        await using var reader = await selectCmd.ExecuteReaderAsync(ct);
        if (await reader.ReadAsync(ct))
        {
            return new WalletInfo(
                UserId: userId,
                Balance: reader.GetInt64(0),
                TotalEarned: reader.GetInt64(1),
                TotalSpent: reader.GetInt64(2),
                LastDailyBonus: reader.IsDBNull(3) ? null : reader.GetDateTime(3),
                CreatedAt: reader.GetDateTime(4));
        }
        await reader.CloseAsync();

        // Create wallet with signup bonus
        await using var insertCmd = conn.CreateCommand();
        insertCmd.CommandText = """
            INSERT INTO u2coin_wallet (user_id) VALUES (@userId)
            ON CONFLICT (user_id) DO NOTHING
            RETURNING balance, total_earned, total_spent, last_daily_bonus, created_at
            """;
        insertCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);

        await using var reader2 = await insertCmd.ExecuteReaderAsync(ct);
        if (await reader2.ReadAsync(ct))
        {
            var wallet = new WalletInfo(
                UserId: userId,
                Balance: reader2.GetInt64(0),
                TotalEarned: reader2.GetInt64(1),
                TotalSpent: reader2.GetInt64(2),
                LastDailyBonus: reader2.IsDBNull(3) ? null : reader2.GetDateTime(3),
                CreatedAt: reader2.GetDateTime(4));
            await reader2.CloseAsync();

            // Log signup bonus transaction
            await LogTransactionAsync(conn, userId, "signup_bonus", 10000, 10000, null, "Welcome bonus: 10,000 u2Coin", ct);
            return wallet;
        }
        await reader2.CloseAsync();

        // Race condition — another thread created it first, fetch again
        return await GetOrCreateWalletAsync(userId, ct);
    }

    /// <summary>Claim daily bonus (500 u2Coin, once per day).</summary>
    public async Task<DailyBonusResult> ClaimDailyBonusAsync(Guid userId, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        // Lock wallet row
        await using var lockCmd = conn.CreateCommand();
        lockCmd.Transaction = tx;
        lockCmd.CommandText = """
            SELECT balance, last_daily_bonus FROM u2coin_wallet
            WHERE user_id = @userId FOR UPDATE
            """;
        lockCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);

        await using var reader = await lockCmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            await reader.CloseAsync();
            await tx.RollbackAsync(ct);
            return new DailyBonusResult(false, 0, "Wallet not found. Please sign in again.");
        }

        var currentBalance = reader.GetInt64(0);
        var lastBonus = reader.IsDBNull(1) ? (DateTime?)null : reader.GetDateTime(1);
        await reader.CloseAsync();

        if (lastBonus.HasValue && lastBonus.Value.ToUniversalTime().Date == DateTime.UtcNow.Date)
        {
            await tx.RollbackAsync(ct);
            return new DailyBonusResult(false, currentBalance, "Daily bonus already claimed today.");
        }

        const long bonusAmount = 500;
        var newBalance = currentBalance + bonusAmount;

        await using var updateCmd = conn.CreateCommand();
        updateCmd.Transaction = tx;
        updateCmd.CommandText = """
            UPDATE u2coin_wallet
            SET balance = @balance, total_earned = total_earned + @bonus,
                last_daily_bonus = NOW(), updated_at = NOW()
            WHERE user_id = @userId
            """;
        updateCmd.Parameters.AddWithValue("balance", NpgsqlDbType.Bigint, newBalance);
        updateCmd.Parameters.AddWithValue("bonus", NpgsqlDbType.Bigint, bonusAmount);
        updateCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        await updateCmd.ExecuteNonQueryAsync(ct);

        await LogTransactionAsync(conn, userId, "daily_bonus", bonusAmount, newBalance, null, "Daily bonus: 500 u2Coin", ct, tx);
        await tx.CommitAsync(ct);

        return new DailyBonusResult(true, newBalance, "Daily bonus claimed! +500 u2Coin");
    }

    /// <summary>Debit balance for placing a bet. Returns (new balance, transaction ID) or (null, 0) if insufficient.</summary>
    public async Task<(long? NewBalance, long TransactionId)> DebitAsync(Guid userId, long amount, string type, string? referenceId, string? description, CancellationToken ct = default)
    {
        if (amount <= 0) throw new ArgumentException("Amount must be positive.", nameof(amount));

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await using var lockCmd = conn.CreateCommand();
        lockCmd.Transaction = tx;
        lockCmd.CommandText = "SELECT balance FROM u2coin_wallet WHERE user_id = @userId FOR UPDATE";
        lockCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);

        var balanceObj = await lockCmd.ExecuteScalarAsync(ct);
        if (balanceObj == null)
        {
            await tx.RollbackAsync(ct);
            return (null, 0);
        }

        var currentBalance = (long)balanceObj;
        if (currentBalance < amount)
        {
            await tx.RollbackAsync(ct);
            return (null, 0);
        }

        var newBalance = currentBalance - amount;

        await using var updateCmd = conn.CreateCommand();
        updateCmd.Transaction = tx;
        updateCmd.CommandText = """
            UPDATE u2coin_wallet
            SET balance = @balance, total_spent = total_spent + @amount, updated_at = NOW()
            WHERE user_id = @userId
            """;
        updateCmd.Parameters.AddWithValue("balance", NpgsqlDbType.Bigint, newBalance);
        updateCmd.Parameters.AddWithValue("amount", NpgsqlDbType.Bigint, amount);
        updateCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        await updateCmd.ExecuteNonQueryAsync(ct);

        var txId = await LogTransactionAsync(conn, userId, type, -amount, newBalance, referenceId, description, ct, tx);
        await tx.CommitAsync(ct);

        return (newBalance, txId);
    }

    /// <summary>Credit balance for winning a bet. Returns (new balance, transaction ID).</summary>
    public async Task<(long NewBalance, long TransactionId)> CreditAsync(Guid userId, long amount, string type, string? referenceId, string? description, CancellationToken ct = default)
    {
        if (amount <= 0) throw new ArgumentException("Amount must be positive.", nameof(amount));

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await using var lockCmd = conn.CreateCommand();
        lockCmd.Transaction = tx;
        lockCmd.CommandText = "SELECT balance FROM u2coin_wallet WHERE user_id = @userId FOR UPDATE";
        lockCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);

        var balanceObj = await lockCmd.ExecuteScalarAsync(ct);
        var currentBalance = balanceObj != null ? (long)balanceObj : 0;
        var newBalance = currentBalance + amount;

        await using var updateCmd = conn.CreateCommand();
        updateCmd.Transaction = tx;
        updateCmd.CommandText = """
            UPDATE u2coin_wallet
            SET balance = @balance, total_earned = total_earned + @amount, updated_at = NOW()
            WHERE user_id = @userId
            """;
        updateCmd.Parameters.AddWithValue("balance", NpgsqlDbType.Bigint, newBalance);
        updateCmd.Parameters.AddWithValue("amount", NpgsqlDbType.Bigint, amount);
        updateCmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        await updateCmd.ExecuteNonQueryAsync(ct);

        var txId = await LogTransactionAsync(conn, userId, type, amount, newBalance, referenceId, description, ct, tx);
        await tx.CommitAsync(ct);

        return (newBalance, txId);
    }

    /// <summary>Get transaction history (paginated, newest first).</summary>
    public async Task<List<TransactionRecord>> GetTransactionsAsync(Guid userId, int page, int size, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT type, amount, balance_after, reference_id, description, created_at
            FROM u2coin_transaction
            WHERE user_id = @userId
            ORDER BY created_at DESC
            LIMIT @limit OFFSET @offset
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        cmd.Parameters.AddWithValue("limit", NpgsqlDbType.Integer, size);
        cmd.Parameters.AddWithValue("offset", NpgsqlDbType.Integer, (page - 1) * size);

        var results = new List<TransactionRecord>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new TransactionRecord(
                Type: reader.GetString(0),
                Amount: reader.GetInt64(1),
                BalanceAfter: reader.GetInt64(2),
                ReferenceId: reader.IsDBNull(3) ? null : reader.GetString(3),
                Description: reader.IsDBNull(4) ? null : reader.GetString(4),
                CreatedAt: reader.GetDateTime(5)));
        }
        return results;
    }

    private static async Task<long> LogTransactionAsync(
        NpgsqlConnection conn, Guid userId, string type, long amount, long balanceAfter,
        string? referenceId, string? description, CancellationToken ct,
        NpgsqlTransaction? tx = null)
    {
        await using var cmd = conn.CreateCommand();
        if (tx != null) cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO u2coin_transaction (user_id, type, amount, balance_after, reference_id, description)
            VALUES (@userId, @type, @amount, @balanceAfter, @refId, @desc)
            RETURNING id
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        cmd.Parameters.AddWithValue("type", NpgsqlDbType.Text, type);
        cmd.Parameters.AddWithValue("amount", NpgsqlDbType.Bigint, amount);
        cmd.Parameters.AddWithValue("balanceAfter", NpgsqlDbType.Bigint, balanceAfter);
        cmd.Parameters.AddWithValue("refId", NpgsqlDbType.Text, (object?)referenceId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("desc", NpgsqlDbType.Text, (object?)description ?? DBNull.Value);
        return (long)(await cmd.ExecuteScalarAsync(ct))!;
    }

    // ── u2Coin Purchase ──────────────────────────────────────────────────

    private static readonly CoinPackage[] Packages =
    {
        new("starter",  "Starter",  1_000,    499),
        new("popular",  "Popular",  5_000,   1999),
        new("value",    "Value",   15_000,   4999),
        new("mega",     "Mega",    50_000,  14999),
    };

    private const decimal CustomCoinPriceUsd = 0.005m; // $0.005 per coin

    public CoinPackage[] GetCoinPackages() => Packages;

    public (long coinAmount, long fiatCents) CalculatePrice(long coinAmount, string? packageId)
    {
        if (!string.IsNullOrEmpty(packageId))
        {
            var pkg = Array.Find(Packages, p => p.Id == packageId)
                ?? throw new ArgumentException($"Unknown package: {packageId}");
            return (pkg.CoinAmount, pkg.PriceCents);
        }

        if (coinAmount < 100) throw new ArgumentException("Minimum purchase is 100 u2Coin.");
        var cents = (long)Math.Ceiling(coinAmount * CustomCoinPriceUsd * 100);
        return (coinAmount, cents);
    }

    public async Task<Guid> CreatePurchaseAsync(Guid userId, long coinAmount, long fiatCents, string paymentMethod, string? providerId = null, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO u2coin_purchase (user_id, coin_amount, fiat_amount_cents, payment_method, payment_provider_id)
            VALUES (@userId, @coins, @cents, @method, @provider)
            RETURNING id
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        cmd.Parameters.AddWithValue("coins", NpgsqlDbType.Bigint, coinAmount);
        cmd.Parameters.AddWithValue("cents", NpgsqlDbType.Bigint, fiatCents);
        cmd.Parameters.AddWithValue("method", NpgsqlDbType.Text, paymentMethod);
        cmd.Parameters.AddWithValue("provider", NpgsqlDbType.Text, (object?)providerId ?? DBNull.Value);
        return (Guid)(await cmd.ExecuteScalarAsync(ct))!;
    }

    public async Task UpdatePurchaseProviderIdAsync(Guid purchaseId, string providerId, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE u2coin_purchase SET payment_provider_id = @provider WHERE id = @id";
        cmd.Parameters.AddWithValue("id", NpgsqlDbType.Uuid, purchaseId);
        cmd.Parameters.AddWithValue("provider", NpgsqlDbType.Text, providerId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task CompletePurchaseAsync(Guid purchaseId, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        // Lock and update purchase
        await using var lockCmd = conn.CreateCommand();
        lockCmd.Transaction = tx;
        lockCmd.CommandText = """
            SELECT user_id, coin_amount, status FROM u2coin_purchase
            WHERE id = @id FOR UPDATE
            """;
        lockCmd.Parameters.AddWithValue("id", NpgsqlDbType.Uuid, purchaseId);

        await using var reader = await lockCmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            await reader.CloseAsync();
            await tx.RollbackAsync(ct);
            return;
        }

        var userId = reader.GetGuid(0);
        var coinAmount = reader.GetInt64(1);
        var status = reader.GetString(2);
        await reader.CloseAsync();

        if (status != "pending")
        {
            await tx.RollbackAsync(ct);
            return; // already processed
        }

        // Mark purchase completed
        await using var updateCmd = conn.CreateCommand();
        updateCmd.Transaction = tx;
        updateCmd.CommandText = "UPDATE u2coin_purchase SET status = 'completed', completed_at = NOW() WHERE id = @id";
        updateCmd.Parameters.AddWithValue("id", NpgsqlDbType.Uuid, purchaseId);
        await updateCmd.ExecuteNonQueryAsync(ct);

        await tx.CommitAsync(ct);

        // Credit wallet (separate transaction inside CreditAsync)
        var (_, _txId) = await CreditAsync(userId, coinAmount, "token_purchase", purchaseId.ToString(),
            $"Token Purchase: {coinAmount:N0} u2Coin", ct);
    }

    public async Task<Guid?> GetPurchaseByProviderIdAsync(string providerId, CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id FROM u2coin_purchase WHERE payment_provider_id = @provider LIMIT 1";
        cmd.Parameters.AddWithValue("provider", NpgsqlDbType.Text, providerId);

        var result = await cmd.ExecuteScalarAsync(ct);
        return result is Guid id ? id : null;
    }

    /// <summary>Ensure u2coin_purchase table exists.</summary>
    public async Task EnsurePurchaseTableAsync(CancellationToken ct = default)
    {
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            CREATE TABLE IF NOT EXISTS u2coin_purchase (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
                coin_amount BIGINT NOT NULL,
                fiat_amount_cents BIGINT NOT NULL,
                currency TEXT NOT NULL DEFAULT 'usd',
                payment_method TEXT NOT NULL,
                payment_provider_id TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TIMESTAMPTZ DEFAULT NOW(),
                completed_at TIMESTAMPTZ
            );
            CREATE INDEX IF NOT EXISTS idx_u2coin_purchase_user ON u2coin_purchase(user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_u2coin_purchase_provider ON u2coin_purchase(payment_provider_id);
            """;
        await cmd.ExecuteNonQueryAsync(ct);
    }
}

public record WalletInfo(Guid UserId, long Balance, long TotalEarned, long TotalSpent, DateTime? LastDailyBonus, DateTime CreatedAt);
public record DailyBonusResult(bool Success, long Balance, string Message);
public record TransactionRecord(string Type, long Amount, long BalanceAfter, string? ReferenceId, string? Description, DateTime CreatedAt);
public record CoinPackage(string Id, string Name, long CoinAmount, long PriceCents);
