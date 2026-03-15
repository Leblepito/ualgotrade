using System;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Services;

/// <summary>
/// Background service that settles active bot bets every 60 seconds.
/// Fetches all bot trades from AI Engine, checks which are closed,
/// and settles matching bets (WIN if trade PnL > 0, LOSS otherwise).
/// </summary>
public sealed class BotBetSettlementService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<BotBetSettlementService> _logger;

    public BotBetSettlementService(
        IServiceScopeFactory scopeFactory,
        ILogger<BotBetSettlementService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("BotBetSettlementService started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await SettleActiveBetsAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during bot bet settlement cycle.");
            }

            await Task.Delay(TimeSpan.FromSeconds(60), stoppingToken);
        }
    }

    private async Task SettleActiveBetsAsync(CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var walletService = scope.ServiceProvider.GetRequiredService<WalletService>();
        var aiClient = scope.ServiceProvider.GetRequiredService<AiSidecarClient>();

        var connectionString =
            config.GetConnectionString("Postgres")
            ?? config["POSTGRES_CONNECTION_STRING"]
            ?? throw new InvalidOperationException("Postgres connection string not configured.");

        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(ct);

        // Get distinct trade_ids from active bets
        await using var selectCmd = conn.CreateCommand();
        selectCmd.CommandText = "SELECT DISTINCT trade_id FROM u2coin_bot_bet WHERE status = 'active'";

        var activeTradeIds = new System.Collections.Generic.HashSet<string>();
        await using var reader = await selectCmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
            activeTradeIds.Add(reader.GetString(0));
        await reader.CloseAsync();

        if (activeTradeIds.Count == 0) return;

        // Fetch all bot trades from AI Engine
        var tradesResult = await aiClient.GetBotTradesAsync();
        if (tradesResult == null) return;

        if (!tradesResult.Value.TryGetProperty("trades", out var tradesArray)) return;

        // Build closed trade map: trade_id → isWin
        foreach (var trade in tradesArray.EnumerateArray())
        {
            var tradeId = trade.TryGetProperty("trade_id", out var tidEl) ? tidEl.GetString() : null;
            if (tradeId == null || !activeTradeIds.Contains(tradeId)) continue;

            var status = trade.TryGetProperty("status", out var stEl) ? stEl.GetString() : null;
            if (status is not "closed" and not "stopped") continue;

            var pnl = trade.TryGetProperty("pnl_usdt", out var pnlEl) ? pnlEl.GetDouble() : 0.0;
            var outcome = pnl > 0 ? "WIN" : "LOSS";

            try
            {
                await SettleBetsForTradeAsync(conn, walletService, tradeId, outcome, ct);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to settle bets for trade {TradeId}.", tradeId);
            }
        }
    }

    private async Task SettleBetsForTradeAsync(
        NpgsqlConnection conn, WalletService walletService,
        string tradeId, string tradeOutcome, CancellationToken ct)
    {
        await using var selectCmd = conn.CreateCommand();
        selectCmd.CommandText = """
            SELECT id, user_id, prediction, amount, payout_multiplier
            FROM u2coin_bot_bet
            WHERE trade_id = @tradeId AND status = 'active'
            """;
        selectCmd.Parameters.AddWithValue("tradeId", NpgsqlDbType.Text, tradeId);

        var bets = new System.Collections.Generic.List<(long Id, Guid UserId, string Prediction, long Amount, decimal PayoutMultiplier)>();
        await using var reader = await selectCmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            bets.Add((
                reader.GetInt64(0),
                reader.GetGuid(1),
                reader.GetString(2),
                reader.GetInt64(3),
                reader.GetDecimal(4)));
        }
        await reader.CloseAsync();

        foreach (var bet in bets)
        {
            var won = bet.Prediction == tradeOutcome;
            var payoutAmount = won ? (long)(bet.Amount * bet.PayoutMultiplier) : 0;
            var status = won ? "won" : "lost";

            await using var updateCmd = conn.CreateCommand();
            updateCmd.CommandText = """
                UPDATE u2coin_bot_bet
                SET status = @status, payout_amount = @payout, trade_outcome = @outcome, settled_at = NOW()
                WHERE id = @id AND status = 'active'
                """;
            updateCmd.Parameters.AddWithValue("status", NpgsqlDbType.Text, status);
            updateCmd.Parameters.AddWithValue("payout", NpgsqlDbType.Bigint, payoutAmount);
            updateCmd.Parameters.AddWithValue("outcome", NpgsqlDbType.Text, tradeOutcome);
            updateCmd.Parameters.AddWithValue("id", NpgsqlDbType.Bigint, bet.Id);
            var rows = await updateCmd.ExecuteNonQueryAsync(ct);

            if (rows > 0 && won)
            {
                var (_, _txId) = await walletService.CreditAsync(
                    bet.UserId, payoutAmount, "bet_win",
                    $"bot_{bet.Id}", $"Won bot bet on trade {tradeId} (+{payoutAmount} u2Coin)", ct);
            }

            _logger.LogInformation(
                "Bot bet {BetId} settled: {Status} (prediction={Prediction}, outcome={Outcome}, payout={Payout}).",
                bet.Id, status, bet.Prediction, tradeOutcome, payoutAmount);
        }
    }
}
