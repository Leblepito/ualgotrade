using System;
using System.Text.Json.Serialization;

namespace FinancePlatform.Domain.Models
{
    public class TradeSetup
    {
        [JsonPropertyName("symbol")]
        public string Symbol { get; set; } = string.Empty;

        [JsonPropertyName("htfTimeframe")]
        public string HtfTimeframe { get; set; } = "1d";

        [JsonPropertyName("ltfTimeframe")]
        public string LtfTimeframe { get; set; } = "1h";

        [JsonPropertyName("direction")]
        public TradeDirection Direction { get; set; } = TradeDirection.Long;

        // HTF Signal
        [JsonPropertyName("fundingRate")]
        public decimal FundingRate { get; set; }

        [JsonPropertyName("fundingSignalTime")]
        public DateTime FundingSignalTime { get; set; }

        // LTF MSB
        [JsonPropertyName("msbType")]
        public string MsbType { get; set; } = string.Empty;

        [JsonPropertyName("msbTime")]
        public DateTime MsbTime { get; set; }

        [JsonPropertyName("msbBreakPrice")]
        public decimal MsbBreakPrice { get; set; }

        // Trade Parameters
        [JsonPropertyName("entryPrice")]
        public decimal EntryPrice { get; set; }

        [JsonPropertyName("stopLoss")]
        public decimal StopLoss { get; set; }

        [JsonPropertyName("takeProfit")]
        public decimal TakeProfit { get; set; }

        [JsonPropertyName("riskRewardRatio")]
        public decimal RiskRewardRatio { get; set; } = 2.0m;

        [JsonPropertyName("riskPercent")]
        public decimal RiskPercent { get; set; }

        // Swing Points (for chart visualization)
        [JsonPropertyName("swingHighPrice")]
        public decimal SwingHighPrice { get; set; }

        [JsonPropertyName("swingHighTime")]
        public DateTime SwingHighTime { get; set; }

        [JsonPropertyName("lowestWickPrice")]
        public decimal LowestWickPrice { get; set; }

        [JsonPropertyName("lowestWickTime")]
        public DateTime LowestWickTime { get; set; }

        // Metadata
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [JsonPropertyName("status")]
        public string Status { get; set; } = "pending";
    }

    public class TradeSetupScanRequest
    {
        [JsonPropertyName("symbol")]
        public string Symbol { get; set; } = "BTCUSDT";

        [JsonPropertyName("htfTimeframe")]
        public string HtfTimeframe { get; set; } = "1d";

        [JsonPropertyName("ltfTimeframe")]
        public string LtfTimeframe { get; set; } = "1h";

        [JsonPropertyName("lookbackCandles")]
        public int LookbackCandles { get; set; } = 500;
    }

    public class TradeSetupScanResponse
    {
        [JsonPropertyName("symbol")]
        public string Symbol { get; set; } = string.Empty;

        [JsonPropertyName("htfTimeframe")]
        public string HtfTimeframe { get; set; } = string.Empty;

        [JsonPropertyName("ltfTimeframe")]
        public string LtfTimeframe { get; set; } = string.Empty;

        [JsonPropertyName("fundingRateStatus")]
        public string FundingRateStatus { get; set; } = string.Empty;

        [JsonPropertyName("lastFundingRate")]
        public decimal LastFundingRate { get; set; }

        [JsonPropertyName("setupPhaseActive")]
        public bool SetupPhaseActive { get; set; }

        [JsonPropertyName("setups")]
        public System.Collections.Generic.List<TradeSetup> Setups { get; set; } = new();

        [JsonPropertyName("scannedAt")]
        public DateTime ScannedAt { get; set; } = DateTime.UtcNow;
    }
}
