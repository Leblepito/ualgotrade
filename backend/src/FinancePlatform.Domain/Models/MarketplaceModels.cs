namespace FinancePlatform.Domain.Models
{
    public class IndicatorCatalogItem
    {
        public Guid Id { get; set; }
        public string Slug { get; set; }
        public string Name { get; set; }
        public string Description { get; set; }
        public string Category { get; set; }
        public string Provider { get; set; } = "u2algo";
        public decimal PriceUsd { get; set; }
        public bool IsFree { get; set; }
        public bool IsSubscription { get; set; }
        public string MinPlan { get; set; } = "free";
        public string IconEmoji { get; set; } = "📊";
        public string PreviewImage { get; set; }
        public List<string> Features { get; set; } = new();
        public decimal RatingAvg { get; set; }
        public int RatingCount { get; set; }
        public int DownloadCount { get; set; }
        public bool IsPublished { get; set; } = true;
        public bool IsOwned { get; set; } // Populated per-user
    }

    public class IndicatorPurchase
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public Guid IndicatorId { get; set; }
        public string PurchaseType { get; set; } = "one_time";
        public decimal AmountUsd { get; set; }
        public string PaymentRef { get; set; }
        public bool IsActive { get; set; } = true;
        public DateTime? ExpiresAt { get; set; }
        public DateTime PurchasedAt { get; set; }
    }

    public class IndicatorReview
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public Guid IndicatorId { get; set; }
        public int Rating { get; set; }
        public string ReviewText { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class CompositeAlertRule
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public string Name { get; set; }
        public string Symbol { get; set; }
        public string Timeframe { get; set; } = "1h";
        public bool IsActive { get; set; } = true;
        public string LogicOperator { get; set; } = "AND";
        public List<AlertCondition> Conditions { get; set; } = new();
        public decimal MinConfidence { get; set; } = 0.7m;
        public string Frequency { get; set; } = "OnlyOnce";
        public DateTime? ExpirationTime { get; set; }
        public List<string> NotificationChannels { get; set; } = new() { "app" };
        public string Status { get; set; } = "active";
        public int TriggerCount { get; set; }
        public DateTime? LastTriggeredAt { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class AlertCondition
    {
        public string Indicator { get; set; }
        public string Signal { get; set; }
        public double Weight { get; set; } = 1.0;
    }

    public class CompositeAlertTrigger
    {
        public Guid Id { get; set; }
        public Guid RuleId { get; set; }
        public string Symbol { get; set; }
        public string Timeframe { get; set; }
        public List<TriggeredSignal> TriggeredSignals { get; set; } = new();
        public decimal ConfidenceScore { get; set; }
        public decimal? PriceAtTrigger { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class TriggeredSignal
    {
        public string Indicator { get; set; }
        public string Signal { get; set; }
        public double Confidence { get; set; }
        public string Details { get; set; }
    }

    public class DailyAnalysis
    {
        public Guid Id { get; set; }
        public string Symbol { get; set; }
        public string Timeframe { get; set; } = "4h";
        public DateTime AnalysisDate { get; set; }
        public string SmcBias { get; set; }
        public List<object> OrderBlocks { get; set; } = new();
        public List<object> BreakerBlocks { get; set; } = new();
        public List<object> FairValueGaps { get; set; } = new();
        public List<object> LiquidityPools { get; set; } = new();
        public object ElliottWaveCount { get; set; }
        public string ElliottTrend { get; set; }
        public List<EntryZone> EntryZones { get; set; } = new();
        public string RiskLevel { get; set; } = "medium";
        public object SummaryJson { get; set; }
        public string AiCommentary { get; set; }
        public bool IsPublished { get; set; }
        public string RequiredPlan { get; set; } = "premium";
        public DateTime CreatedAt { get; set; }
    }

    public class EntryZone
    {
        public string Type { get; set; } // long, short
        public decimal PriceLow { get; set; }
        public decimal PriceHigh { get; set; }
        public decimal Confidence { get; set; }
        public List<string> Reasons { get; set; } = new();
        public decimal? StopLoss { get; set; }
        public List<decimal> Targets { get; set; } = new();
    }
}
