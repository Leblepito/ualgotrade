using System;

namespace FinancePlatform.Domain.Models;

/// <summary>
/// A follower's subscription to copy a leader's trades.
/// Invariants: risk_multiplier 0.1–3.0, max_position_size > 0.
/// </summary>
public class CopyTradeSubscription
{
    public Guid Id { get; set; }
    public Guid FollowerId { get; set; }
    public Guid LeaderId { get; set; }

    /// <summary>Multiplier applied to leader's position size (0.1–3.0).</summary>
    public decimal RiskMultiplier { get; set; } = 1.0m;

    /// <summary>Maximum position size in USDT for this subscription.</summary>
    public decimal MaxPositionSize { get; set; } = 100m;

    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UnsubscribedAt { get; set; }
}

/// <summary>
/// Record of a single copy-trade execution (one per leader trade per follower).
/// </summary>
public class CopyTradeExecution
{
    public Guid Id { get; set; }
    public Guid SubscriptionId { get; set; }
    public Guid OriginalTradeId { get; set; }
    public Guid? CopyTradeId { get; set; }

    public string Symbol { get; set; } = string.Empty;
    public string Side { get; set; } = string.Empty; // BUY / SELL
    public decimal OriginalQuantity { get; set; }
    public decimal CopiedQuantity { get; set; }
    public decimal? Slippage { get; set; }

    public CopyTradeStatus Status { get; set; } = CopyTradeStatus.Pending;
    public string? FailReason { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public enum CopyTradeStatus
{
    Pending,
    Executed,
    PartialFill,
    Failed,
    RiskRejected,
    Skipped
}

/// <summary>Leader stats shown on the leaderboard.</summary>
public class CopyTradeLeader
{
    public Guid UserId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public int FollowerCount { get; set; }
    public decimal WinRate { get; set; }
    public decimal ProfitFactor { get; set; }
    public decimal TotalPnl { get; set; }
    public int TradeCount { get; set; }
}
