using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.Application.Interfaces;
using FinancePlatform.Domain.Models;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Services;

public sealed class FundingMsbSetupService
{
    private readonly CoinalyzeFundingScraper _fundingScraper;
    private readonly IMarketStructureService _msService;
    private readonly IMarketDataProvider _marketDataProvider;
    private readonly TelegramSignalService _telegramService;
    private readonly ILogger<FundingMsbSetupService> _logger;

    public FundingMsbSetupService(
        CoinalyzeFundingScraper fundingScraper,
        IMarketStructureService msService,
        IMarketDataProvider marketDataProvider,
        TelegramSignalService telegramService,
        ILogger<FundingMsbSetupService> logger)
    {
        _fundingScraper = fundingScraper;
        _msService = msService;
        _marketDataProvider = marketDataProvider;
        _telegramService = telegramService;
        _logger = logger;
    }

    /// <summary>
    /// Scans for Funding Rate MSB trade setups.
    /// Strategy: When HTF funding rate is negative (red) → look for bullish MSB on LTF → LONG setup.
    /// </summary>
    public async Task<TradeSetupScanResponse> ScanForSetupsAsync(
        string symbol,
        string htfTimeframe,
        string ltfTimeframe,
        int lookbackCandles = 500,
        CancellationToken ct = default)
    {
        var response = new TradeSetupScanResponse
        {
            Symbol = symbol,
            HtfTimeframe = htfTimeframe,
            LtfTimeframe = ltfTimeframe,
        };

        try
        {
            // ──────────────────────────────────────────────────
            // STEP 1: Check HTF funding rate
            // ──────────────────────────────────────────────────
            var fundingRates = await _fundingScraper.GetBinanceHistoricalFundingRatesAsync(
                symbol, 100, null, null, ct);

            if (fundingRates == null || fundingRates.Count == 0)
            {
                response.FundingRateStatus = "no_data";
                _logger.LogWarning("No funding rate data available for {Symbol}", symbol);
                return response;
            }

            // Sort by time descending to get latest first
            var sorted = fundingRates.OrderByDescending(f => f.Time).ToList();

            // Calculate how many 8h funding rate periods fit in one HTF period
            int periodsPerHtf = GetFundingPeriodsPerTimeframe(htfTimeframe);

            // Get the funding rates for the last closed HTF period
            var lastPeriodRates = sorted.Skip(0).Take(periodsPerHtf).ToList();

            if (lastPeriodRates.Count == 0)
            {
                response.FundingRateStatus = "insufficient_data";
                return response;
            }

            decimal avgFundingRate = lastPeriodRates.Average(f => f.RatePercent);
            response.LastFundingRate = avgFundingRate;

            // ONLY LONG: negative funding rate = red candle = buy setup phase
            if (avgFundingRate >= 0)
            {
                response.FundingRateStatus = "positive";
                response.SetupPhaseActive = false;
                _logger.LogInformation("Funding rate positive ({Rate}%), no LONG setup phase", avgFundingRate);
                return response;
            }

            response.FundingRateStatus = "negative";
            response.SetupPhaseActive = true;

            var fundingSignalTime = DateTimeOffset.FromUnixTimeSeconds(lastPeriodRates[0].Time).UtcDateTime;

            _logger.LogInformation(
                "Negative funding rate detected ({Rate}%). Scanning LTF {Ltf} for bullish MSB...",
                avgFundingRate, ltfTimeframe);

            // ──────────────────────────────────────────────────
            // STEP 2: Scan LTF for bullish Market Structure Breaks
            // ──────────────────────────────────────────────────
            var msRequest = new MarketStructureRequest
            {
                Symbol = symbol,
                Timeframe = ltfTimeframe,
                Limit = lookbackCandles,
                ZigZagLength = 7,
                FibFactor = 0.33f,
            };

            var msResponse = await _msService.CalculateMarketStructureAsync(msRequest);

            if (msResponse?.MarketStructureBreaks == null || msResponse.MarketStructureBreaks.Count == 0)
            {
                _logger.LogInformation("No MSBs found on {Ltf}", ltfTimeframe);
                return response;
            }

            // Get LTF candles for SL calculation
            var ltfCandles = await _marketDataProvider.GetKlinesAsync(symbol, ltfTimeframe, lookbackCandles);
            if (ltfCandles == null || ltfCandles.Count == 0)
            {
                _logger.LogWarning("No LTF candles available for {Symbol} {Ltf}", symbol, ltfTimeframe);
                return response;
            }

            // ──────────────────────────────────────────────────
            // STEP 3: Build setups from bullish MSBs
            // ──────────────────────────────────────────────────
            var bullishMsbs = msResponse.MarketStructureBreaks
                .Where(msb => msb.Type == "Bullish")
                .OrderByDescending(msb => msb.Date)
                .Take(5) // Latest 5 bullish MSBs
                .ToList();

            foreach (var msb in bullishMsbs)
            {
                var setup = BuildLongSetup(
                    symbol, htfTimeframe, ltfTimeframe,
                    avgFundingRate, fundingSignalTime,
                    msb, ltfCandles);

                if (setup != null)
                {
                    response.Setups.Add(setup);
                }
            }

            // Send Telegram notification for the most recent setup
            if (response.Setups.Count > 0)
            {
                var latestSetup = response.Setups[0];
                _ = SendTelegramNotification(latestSetup, ct);
            }

            _logger.LogInformation("Found {Count} LONG setups for {Symbol}", response.Setups.Count, symbol);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error scanning for funding MSB setups: {Symbol}", symbol);
            response.FundingRateStatus = "error";
        }

        return response;
    }

    /// <summary>
    /// Builds a LONG setup from a bullish MSB.
    /// Entry: H1 price (the broken swing high)
    /// SL: Lowest wick between H1 and break candle - 0.1% buffer
    /// TP: Entry + 2 × (Entry - SL) → 1:2 R:R
    /// </summary>
    private TradeSetup? BuildLongSetup(
        string symbol,
        string htfTimeframe,
        string ltfTimeframe,
        decimal fundingRate,
        DateTime fundingSignalTime,
        MarketStructureBreak msb,
        List<Candle> candles)
    {
        try
        {
            // H1 = BrokenSwingPoint for bullish MSB (the previous high that was broken)
            var h1 = msb.BrokenSwingPoint;
            int h1Index = h1.Index;
            int breakIndex = msb.BreakCandleIndex;

            if (h1Index < 0 || breakIndex < 0 || h1Index >= candles.Count || breakIndex >= candles.Count)
                return null;

            // Ensure valid range
            int rangeStart = Math.Min(h1Index, breakIndex);
            int rangeEnd = Math.Max(h1Index, breakIndex);

            if (rangeStart < 0) rangeStart = 0;
            if (rangeEnd >= candles.Count) rangeEnd = candles.Count - 1;

            // Find the lowest wick (Low) between H1 and break candle
            decimal lowestWick = decimal.MaxValue;
            DateTime lowestWickTime = DateTime.MinValue;

            for (int i = rangeStart; i <= rangeEnd; i++)
            {
                if (candles[i].Low < lowestWick)
                {
                    lowestWick = candles[i].Low;
                    lowestWickTime = candles[i].DateTime;
                }
            }

            if (lowestWick == decimal.MaxValue || lowestWick <= 0)
                return null;

            // Entry = H1 price (the broken swing high level)
            decimal entry = h1.Price;

            // SL = lowest wick - 0.1% buffer
            decimal slBuffer = lowestWick * 0.001m;
            decimal stopLoss = lowestWick - slBuffer;

            // Ensure SL is below entry
            if (stopLoss >= entry)
                return null;

            // TP = Entry + 2 × (Entry - SL) → 1:2 R:R
            decimal risk = entry - stopLoss;
            decimal takeProfit = entry + 2m * risk;

            // Risk percent
            decimal riskPercent = entry > 0 ? (risk / entry) * 100m : 0m;

            return new TradeSetup
            {
                Symbol = symbol,
                HtfTimeframe = htfTimeframe,
                LtfTimeframe = ltfTimeframe,
                Direction = TradeDirection.Long,

                FundingRate = fundingRate,
                FundingSignalTime = fundingSignalTime,

                MsbType = "Bullish",
                MsbTime = msb.BreakCandleDate,
                MsbBreakPrice = entry,

                EntryPrice = entry,
                StopLoss = stopLoss,
                TakeProfit = takeProfit,
                RiskRewardRatio = 2.0m,
                RiskPercent = Math.Round(riskPercent, 4),

                SwingHighPrice = h1.Price,
                SwingHighTime = h1.Date,
                LowestWickPrice = lowestWick,
                LowestWickTime = lowestWickTime,

                CreatedAt = DateTime.UtcNow,
                Status = "pending",
            };
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to build LONG setup from MSB at {Date}", msb.Date);
            return null;
        }
    }

    /// <summary>
    /// Returns how many 8-hour funding rate periods fit in one timeframe period.
    /// </summary>
    private static int GetFundingPeriodsPerTimeframe(string timeframe) => timeframe.ToLowerInvariant() switch
    {
        "8h" => 1,
        "1d" or "1D" => 3,      // 24h / 8h = 3
        "3d" or "3D" => 9,      // 72h / 8h = 9
        "1w" or "1W" => 21,     // 168h / 8h = 21
        "1m" or "1M" => 90,     // ~30 days × 3 = 90
        _ => 3,                  // Default to 1 day
    };

    private async Task SendTelegramNotification(TradeSetup setup, CancellationToken ct)
    {
        try
        {
            if (!_telegramService.IsEnabled) return;

            var emoji = setup.Direction == TradeDirection.Long ? "\U0001f7e2" : "\U0001f534";
            var dirLabel = setup.Direction == TradeDirection.Long ? "LONG" : "SHORT";
            var slPct = setup.EntryPrice > 0
                ? ((setup.StopLoss - setup.EntryPrice) / setup.EntryPrice * 100m)
                : 0m;
            var tpPct = setup.EntryPrice > 0
                ? ((setup.TakeProfit - setup.EntryPrice) / setup.EntryPrice * 100m)
                : 0m;

            await _telegramService.SendOpportunityAsync(
                setup.Symbol,
                dirLabel,
                score: 3,
                reasons: new[]
                {
                    $"HTF {setup.HtfTimeframe} Funding: {setup.FundingRate:F4}%",
                    $"LTF {setup.LtfTimeframe} {setup.MsbType} MSB",
                    $"Entry: {setup.EntryPrice:F2} | SL: {setup.StopLoss:F2} ({slPct:F2}%) | TP: {setup.TakeProfit:F2} ({tpPct:+F2}%)",
                    $"R:R 1:{setup.RiskRewardRatio:F0}"
                },
                DateTimeOffset.UtcNow,
                ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to send Telegram notification for setup");
        }
    }
}
