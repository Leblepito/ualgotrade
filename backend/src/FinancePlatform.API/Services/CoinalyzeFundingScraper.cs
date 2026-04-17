using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Services
{
    public class CoinalyzeFundingScraper
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<CoinalyzeFundingScraper> _logger;

        public record FundingData(decimal Rate, decimal OpenInterest, string Source)
        {
            public FundingData(decimal rate, string source) : this(rate, 0, source) { }
        }

        public record FundingRateHistoryDto(long Time, decimal Rate, decimal RatePercent);

        public CoinalyzeFundingScraper(ILogger<CoinalyzeFundingScraper> logger, IHttpClientFactory httpClientFactory)
        {
            _logger = logger;
            _httpClientFactory = httpClientFactory;
        }

        private HttpClient CreateClient() => _httpClientFactory.CreateClient("CoinalyzeFunding");

        public virtual async Task<List<FundingRateHistoryDto>> GetBinanceHistoricalFundingRatesAsync(
            string symbol, int limit, long? startTimeMs, long? endTimeMs, CancellationToken ct)
        {
            var normalized = (symbol ?? "BTCUSDT").Trim().ToUpperInvariant();
            limit = Math.Clamp(limit, 1, 1000);

            // Try Binance first
            var result = await TryBinanceHistoricalAsync(normalized, limit, startTimeMs, endTimeMs, ct);
            if (result.Count > 0) return result;

            // Fallback to Bybit when Binance is geo-blocked (HTTP 451)
            result = await TryBybitHistoricalAsync(normalized, limit, startTimeMs, endTimeMs, ct);
            if (result.Count > 0) return result;

            // Fallback to OKX (works from US servers)
            result = await TryOkxHistoricalAsync(normalized, limit, ct);
            return result;
        }

        private async Task<List<FundingRateHistoryDto>> TryBinanceHistoricalAsync(
            string symbol, int limit, long? startTimeMs, long? endTimeMs, CancellationToken ct)
        {
            try
            {
                var url = $"https://fapi.binance.com/fapi/v1/fundingRate?symbol={symbol}&limit={limit}";
                if (startTimeMs.HasValue) url += $"&startTime={startTimeMs.Value}";
                if (endTimeMs.HasValue) url += $"&endTime={endTimeMs.Value}";

                using var res = await CreateClient().GetAsync(url, ct);
                if (!res.IsSuccessStatusCode)
                    return new List<FundingRateHistoryDto>();

                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                if (doc.RootElement.ValueKind != JsonValueKind.Array)
                    return new List<FundingRateHistoryDto>();

                var result = new List<FundingRateHistoryDto>();
                foreach (var item in doc.RootElement.EnumerateArray())
                {
                    if (!item.TryGetProperty("fundingRate", out var rateEl) ||
                        !item.TryGetProperty("fundingTime", out var timeEl))
                        continue;

                    if (!decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                        continue;

                    var timeMs = timeEl.GetInt64();
                    var timeSec = timeMs / 1000;

                    result.Add(new FundingRateHistoryDto(timeSec, rate, rate * 100m));
                }

                return result;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Binance historical funding rate fetch failed for {Symbol}", symbol);
                return new List<FundingRateHistoryDto>();
            }
        }

        private async Task<List<FundingRateHistoryDto>> TryBybitHistoricalAsync(
            string symbol, int limit, long? startTimeMs, long? endTimeMs, CancellationToken ct)
        {
            try
            {
                var result = new List<FundingRateHistoryDto>();
                // Bybit max per page = 200, so paginate if needed
                int remaining = limit;
                long? cursor = endTimeMs;

                while (remaining > 0)
                {
                    int pageSize = Math.Min(remaining, 200);
                    var url = $"https://api.bybit.com/v5/market/funding/history?category=linear&symbol={symbol}&limit={pageSize}";
                    if (startTimeMs.HasValue) url += $"&startTime={startTimeMs.Value}";
                    if (cursor.HasValue) url += $"&endTime={cursor.Value}";

                    using var res = await CreateClient().GetAsync(url, ct);
                    if (!res.IsSuccessStatusCode) break;

                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                    if (!doc.RootElement.TryGetProperty("result", out var resultEl) ||
                        !resultEl.TryGetProperty("list", out var list) ||
                        list.ValueKind != JsonValueKind.Array ||
                        list.GetArrayLength() == 0)
                        break;

                    int fetched = 0;
                    long earliestTimeMs = long.MaxValue;

                    foreach (var item in list.EnumerateArray())
                    {
                        if (!item.TryGetProperty("fundingRate", out var rateEl) ||
                            !item.TryGetProperty("fundingRateTimestamp", out var timeEl))
                            continue;

                        if (!decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            continue;

                        long timeMs;
                        if (timeEl.ValueKind == JsonValueKind.String)
                        {
                            if (!long.TryParse(timeEl.GetString(), out timeMs)) continue;
                        }
                        else
                        {
                            timeMs = timeEl.GetInt64();
                        }

                        if (timeMs < earliestTimeMs) earliestTimeMs = timeMs;
                        var timeSec = timeMs / 1000;

                        result.Add(new FundingRateHistoryDto(timeSec, rate, rate * 100m));
                        fetched++;
                    }

                    remaining -= fetched;
                    if (fetched < pageSize) break; // No more data

                    // Move cursor to before the earliest item
                    cursor = earliestTimeMs - 1;
                }

                // Bybit returns newest-first; sort oldest-first to match Binance
                result.Sort((a, b) => a.Time.CompareTo(b.Time));
                return result;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Bybit historical funding rate fetch failed for {Symbol}", symbol);
                return new List<FundingRateHistoryDto>();
            }
        }

        /// <summary>
        /// Convert "BTCUSDT" → "BTC-USDT-SWAP" for OKX API format.
        /// </summary>
        private static string ToOkxInstId(string symbol)
        {
            // Remove USDT suffix and rebuild
            if (symbol.EndsWith("USDT", StringComparison.OrdinalIgnoreCase))
            {
                var baseCoin = symbol[..^4]; // e.g. "BTC"
                return $"{baseCoin}-USDT-SWAP";
            }
            return $"{symbol}-SWAP";
        }

        private async Task<List<FundingRateHistoryDto>> TryOkxHistoricalAsync(
            string symbol, int limit, CancellationToken ct)
        {
            try
            {
                var instId = ToOkxInstId(symbol);
                var result = new List<FundingRateHistoryDto>();
                int remaining = limit;
                string? afterParam = null; // OKX pagination: fundingTime of oldest entry

                while (remaining > 0)
                {
                    int pageSize = Math.Min(remaining, 100); // OKX max per page = 100
                    var url = $"https://www.okx.com/api/v5/public/funding-rate-history?instId={instId}&limit={pageSize}";
                    if (afterParam != null) url += $"&after={afterParam}";

                    using var res = await CreateClient().GetAsync(url, ct);
                    if (!res.IsSuccessStatusCode) break;

                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                    if (!doc.RootElement.TryGetProperty("data", out var data) ||
                        data.ValueKind != JsonValueKind.Array ||
                        data.GetArrayLength() == 0)
                        break;

                    int fetched = 0;
                    string? oldestFundingTime = null;

                    foreach (var item in data.EnumerateArray())
                    {
                        if (!item.TryGetProperty("fundingRate", out var rateEl) ||
                            !item.TryGetProperty("fundingTime", out var timeEl))
                            continue;

                        var rateStr = rateEl.GetString();
                        var timeStr = timeEl.GetString();
                        if (rateStr == null || timeStr == null) continue;

                        if (!decimal.TryParse(rateStr, NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            continue;

                        if (!long.TryParse(timeStr, out var timeMs))
                            continue;

                        var timeSec = timeMs / 1000;
                        result.Add(new FundingRateHistoryDto(timeSec, rate, rate * 100m));
                        oldestFundingTime = timeStr;
                        fetched++;
                    }

                    remaining -= fetched;
                    if (fetched < pageSize || oldestFundingTime == null) break;

                    // OKX "after" = return records before this fundingTime
                    afterParam = oldestFundingTime;
                }

                // OKX returns newest-first; sort oldest-first
                result.Sort((a, b) => a.Time.CompareTo(b.Time));
                return result;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "OKX historical funding rate fetch failed for {Symbol}", symbol);
                return new List<FundingRateHistoryDto>();
            }
        }

        public virtual async Task<(decimal current, decimal predicted)> GetBtcAggregatedFundingRateAsync(CancellationToken cancellationToken)
        {
            var (currentRates, predictedRates) = await FetchAllRatesAsync(cancellationToken);

            if (currentRates.Count == 0)
            {
                throw new InvalidOperationException("Could not fetch funding rates from any exchange");
            }

            // Use OI-weighted average (Coinalyze-style) instead of simple average
            var frAvg = CalculateOiWeightedAverage(currentRates);
            var pfrAvg = predictedRates.Count > 0 ? CalculateOiWeightedAverage(predictedRates) : frAvg;

            return (frAvg, pfrAvg);
        }

        public async Task<List<FundingData>> GetIndividualRatesAsync(CancellationToken cancellationToken)
        {
            var (currentRates, _) = await FetchAllRatesAsync(cancellationToken);
            return currentRates;
        }

        public async Task<(List<FundingData> current, List<FundingData> predicted)> GetAllRatesAsync(CancellationToken cancellationToken)
        {
            return await FetchAllRatesAsync(cancellationToken);
        }

        public virtual async Task<decimal> GetBinanceFundingRatePercentAsync(string symbol, CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(symbol))
            {
                throw new ArgumentException("Symbol is required.", nameof(symbol));
            }

            var normalized = symbol.Trim().ToUpperInvariant();

            // Try Binance first
            try
            {
                var url = $"https://fapi.binance.com/fapi/v1/fundingRate?symbol={normalized}&limit=1";
                using var res = await CreateClient().GetAsync(url, cancellationToken);
                if (res.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(cancellationToken));
                    if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 0)
                    {
                        var first = doc.RootElement[0];
                        if (first.TryGetProperty("fundingRate", out var rateEl) &&
                            decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                        {
                            return rate * 100m;
                        }
                    }
                }
            }
            catch { /* Binance failed, try Bybit */ }

            // Fallback to Bybit
            try
            {
                var bybitUrl = $"https://api.bybit.com/v5/market/funding/history?category=linear&symbol={normalized}&limit=1";
                using var bybitRes = await CreateClient().GetAsync(bybitUrl, cancellationToken);
                if (bybitRes.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await bybitRes.Content.ReadAsStringAsync(cancellationToken));
                    if (doc.RootElement.TryGetProperty("result", out var resultEl) &&
                        resultEl.TryGetProperty("list", out var list) &&
                        list.ValueKind == JsonValueKind.Array && list.GetArrayLength() > 0)
                    {
                        var first = list[0];
                        if (first.TryGetProperty("fundingRate", out var rateEl) &&
                            decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                        {
                            return rate * 100m;
                        }
                    }
                }
            }
            catch { /* Bybit also failed */ }

            // Fallback to OKX
            try
            {
                var okxInstId = ToOkxInstId(normalized);
                var okxUrl = $"https://www.okx.com/api/v5/public/funding-rate?instId={okxInstId}";
                using var okxRes = await CreateClient().GetAsync(okxUrl, cancellationToken);
                if (okxRes.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await okxRes.Content.ReadAsStringAsync(cancellationToken));
                    if (doc.RootElement.TryGetProperty("data", out var data) &&
                        data.ValueKind == JsonValueKind.Array && data.GetArrayLength() > 0)
                    {
                        var first = data[0];
                        if (first.TryGetProperty("fundingRate", out var rateEl) &&
                            decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                        {
                            return rate * 100m;
                        }
                    }
                }
            }
            catch { /* OKX also failed */ }

            throw new InvalidOperationException($"Funding rate not available for {normalized} from any exchange.");
        }

        private async Task<(List<FundingData> current, List<FundingData> predicted)> FetchAllRatesAsync(CancellationToken cancellationToken)
        {
            var currentRates = new List<FundingData>();
            var predictedRates = new List<FundingData>();

            var tasks = new List<Task>
            {
                FetchBinanceUsdtAsync(currentRates, predictedRates, cancellationToken),
                FetchBitmexUsdtAsync(currentRates, predictedRates, cancellationToken),
                FetchBybitUsdtAsync(currentRates, predictedRates, cancellationToken),
                FetchHuobiUsdtAsync(currentRates, predictedRates, cancellationToken),
                FetchHyperliquidAsync(currentRates, predictedRates, cancellationToken),
                FetchKrakenUsdtAsync(currentRates, predictedRates, cancellationToken),
                FetchOkxUsdtAsync(currentRates, predictedRates, cancellationToken),
                FetchWooXAsync(currentRates, predictedRates, cancellationToken),

                FetchBinanceCoinMAsync(currentRates, predictedRates, cancellationToken),
                FetchBitmexUsdAsync(currentRates, predictedRates, cancellationToken),
                FetchBybitInverseAsync(currentRates, predictedRates, cancellationToken),
                FetchDeribitAsync(currentRates, predictedRates, cancellationToken),
                FetchHuobiUsdAsync(currentRates, predictedRates, cancellationToken),
                FetchKrakenUsdAsync(currentRates, predictedRates, cancellationToken),
                FetchOkxUsdAsync(currentRates, predictedRates, cancellationToken),
            };

            await Task.WhenAll(tasks);

            return (currentRates, predictedRates);
        }

        private static decimal CalculateSimpleAverage(List<FundingData> data)
        {
            if (data.Count == 0) return 0;

            var validRates = new List<decimal>();
            foreach (var d in data)
            {
                if (d.Rate > -1m && d.Rate < 1m)
                {
                    validRates.Add(d.Rate);
                }
            }

            if (validRates.Count == 0) return 0;

            decimal sum = 0;
            foreach (var rate in validRates)
            {
                sum += rate;
            }

            return sum / validRates.Count;
        }

        /// <summary>
        /// Calculates weighted average funding rate using open interest as weights.
        /// Exchanges with more open interest have proportionally more influence.
        /// Falls back to simple average if no OI data is available.
        /// </summary>
        public static decimal CalculateOiWeightedAverage(List<FundingData> data)
        {
            if (data.Count == 0) return 0;

            var valid = new List<FundingData>();
            foreach (var d in data)
            {
                if (d.Rate > -1m && d.Rate < 1m)
                    valid.Add(d);
            }
            if (valid.Count == 0) return 0;

            decimal totalOi = 0;
            foreach (var d in valid) totalOi += d.OpenInterest;

            // If no OI data at all, fallback to simple average
            if (totalOi <= 0)
            {
                decimal sum = 0;
                foreach (var d in valid) sum += d.Rate;
                return sum / valid.Count;
            }

            decimal weighted = 0;
            foreach (var d in valid)
            {
                var weight = d.OpenInterest > 0 ? d.OpenInterest / totalOi : 0;
                weighted += d.Rate * weight;
            }
            return weighted;
        }

        #region Binance

        private async Task FetchBinanceUsdtAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                decimal oi = 0;
                var resOi = await CreateClient().GetAsync("https://fapi.binance.com/fapi/v1/openInterest?symbol=BTCUSDT", ct);
                if (resOi.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await resOi.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("openInterest", out var oiEl))
                    {
                        decimal.TryParse(oiEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out oi);
                    }
                }

                var res = await CreateClient().GetAsync("https://fapi.binance.com/fapi/v1/fundingRate?symbol=BTCUSDT&limit=1", ct);
                if (res.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                    foreach (var item in doc.RootElement.EnumerateArray())
                    {
                        if (item.TryGetProperty("fundingRate", out var rateEl))
                        {
                            if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            {
                                rate *= 100;
                                lock (current) current.Add(new FundingData(rate, oi, "Binance-USDT"));
                            }
                        }
                    }
                }
                
                var res2 = await CreateClient().GetAsync("https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT", ct);
                if (res2.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res2.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("lastFundingRate", out var rateEl))
                    {
                        if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                        {
                            rate *= 100;
                            lock (predicted) predicted.Add(new FundingData(rate, oi, "Binance-USDT"));
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Binance-USDT"); }
        }

        private async Task FetchBinanceCoinMAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                decimal oi = 0;
                var resOi = await CreateClient().GetAsync("https://dapi.binance.com/dapi/v1/openInterest?symbol=BTCUSD_PERP", ct);
                if (resOi.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await resOi.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("openInterest", out var oiEl))
                    {
                        decimal.TryParse(oiEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out oi);
                    }
                }

                var res = await CreateClient().GetAsync("https://dapi.binance.com/dapi/v1/fundingRate?symbol=BTCUSD_PERP&limit=1", ct);
                if (res.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                    foreach (var item in doc.RootElement.EnumerateArray())
                    {
                        if (item.TryGetProperty("fundingRate", out var rateEl))
                        {
                            if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            {
                                rate *= 100;
                                lock (current) current.Add(new FundingData(rate, oi, "Binance-USD"));
                            }
                        }
                    }
                }
                
                var res2 = await CreateClient().GetAsync("https://dapi.binance.com/dapi/v1/premiumIndex?symbol=BTCUSD_PERP", ct);
                if (res2.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res2.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var item in doc.RootElement.EnumerateArray())
                        {
                            if (item.TryGetProperty("lastFundingRate", out var rateEl))
                            {
                                if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                                {
                                    rate *= 100;
                                    lock (predicted) predicted.Add(new FundingData(rate, oi, "Binance-USD"));
                                }
                                break;
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Binance-COINM"); }
        }

        #endregion

        #region BitMEX

        private async Task FetchBitmexUsdtAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://www.bitmex.com/api/v1/instrument?symbol=XBTUSDT", ct);
                if (res.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                    foreach (var item in doc.RootElement.EnumerateArray())
                    {
                        decimal oi = 0;
                        if (item.TryGetProperty("openInterest", out var oiEl)) oi = oiEl.GetDecimal();
                        
                        if (item.TryGetProperty("fundingRate", out var rateEl) && rateEl.ValueKind == JsonValueKind.Number)
                        {
                            var rate = rateEl.GetDecimal() * 100;
                            lock (current) current.Add(new FundingData(rate, oi, "BitMEX-XBTUSDT"));
                        }
                        
                        if (item.TryGetProperty("indicativeFundingRate", out var predEl) && predEl.ValueKind == JsonValueKind.Number)
                        {
                            var rate = predEl.GetDecimal() * 100;
                            lock (predicted) predicted.Add(new FundingData(rate, oi, "BitMEX-XBTUSDT"));
                        }
                        break;
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "BitMEX-XBTUSDT"); }
        }

        private async Task FetchBitmexUsdAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://www.bitmex.com/api/v1/instrument?symbol=XBTUSD", ct);
                if (res.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                    foreach (var item in doc.RootElement.EnumerateArray())
                    {
                        decimal oi = 0;
                        if (item.TryGetProperty("openInterest", out var oiEl)) oi = oiEl.GetDecimal();
                        
                        if (item.TryGetProperty("fundingRate", out var rateEl) && rateEl.ValueKind == JsonValueKind.Number)
                        {
                            var rate = rateEl.GetDecimal() * 100;
                            lock (current) current.Add(new FundingData(rate, oi, "BitMEX-XBTUSD"));
                        }
                        
                        if (item.TryGetProperty("indicativeFundingRate", out var predEl) && predEl.ValueKind == JsonValueKind.Number)
                        {
                            var rate = predEl.GetDecimal() * 100;
                            lock (predicted) predicted.Add(new FundingData(rate, oi, "BitMEX-XBTUSD"));
                        }
                        break;
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "BitMEX-XBTUSD"); }
        }

        #endregion

        #region Bybit

        private async Task FetchBybitUsdtAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                decimal oi = 0;
                var resTicker = await CreateClient().GetAsync("https://api.bybit.com/v5/market/tickers?category=linear&symbol=BTCUSDT", ct);
                if (resTicker.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await resTicker.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("result", out var result) && result.TryGetProperty("list", out var list))
                    {
                        foreach (var item in list.EnumerateArray())
                        {
                            if (item.TryGetProperty("openInterest", out var oiEl))
                            {
                                decimal.TryParse(oiEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out oi);
                            }
                        }
                    }
                }

                var histRes = await CreateClient().GetAsync("https://api.bybit.com/v5/market/funding/history?category=linear&symbol=BTCUSDT&limit=1", ct);
                if (histRes.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await histRes.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("result", out var result) && result.TryGetProperty("list", out var list))
                    {
                        foreach (var item in list.EnumerateArray())
                        {
                            if (item.TryGetProperty("fundingRate", out var rateEl))
                            {
                                if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                                {
                                    rate *= 100;
                                    lock (current) current.Add(new FundingData(rate, oi, "Bybit-USDT"));
                                }
                            }
                        }
                    }
                }
                
                if (resTicker.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await resTicker.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("result", out var result) && result.TryGetProperty("list", out var list))
                    {
                        foreach (var item in list.EnumerateArray())
                        {
                            if (item.TryGetProperty("fundingRate", out var rateEl))
                            {
                                if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                                {
                                    rate *= 100;
                                    lock (predicted) predicted.Add(new FundingData(rate, oi, "Bybit-USDT"));
                                }
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Bybit-USDT"); }
        }

        private async Task FetchBybitInverseAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                decimal oi = 0;
                var resTicker = await CreateClient().GetAsync("https://api.bybit.com/v5/market/tickers?category=inverse&symbol=BTCUSD", ct);
                if (resTicker.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await resTicker.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("result", out var result) && result.TryGetProperty("list", out var list))
                    {
                        foreach (var item in list.EnumerateArray())
                        {
                            if (item.TryGetProperty("openInterest", out var oiEl))
                            {
                                decimal.TryParse(oiEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out oi);
                            }
                        }
                    }
                }

                var histRes = await CreateClient().GetAsync("https://api.bybit.com/v5/market/funding/history?category=inverse&symbol=BTCUSD&limit=1", ct);
                if (histRes.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await histRes.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("result", out var result) && result.TryGetProperty("list", out var list))
                    {
                        foreach (var item in list.EnumerateArray())
                        {
                            if (item.TryGetProperty("fundingRate", out var rateEl))
                            {
                                if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                                {
                                    rate *= 100;
                                    lock (current) current.Add(new FundingData(rate, oi, "Bybit-USD"));
                                }
                            }
                        }
                    }
                }
                
                if (resTicker.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await resTicker.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("result", out var result) && result.TryGetProperty("list", out var list))
                    {
                        foreach (var item in list.EnumerateArray())
                        {
                            if (item.TryGetProperty("fundingRate", out var rateEl))
                            {
                                if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                                {
                                    rate *= 100;
                                    lock (predicted) predicted.Add(new FundingData(rate, oi, "Bybit-USD"));
                                }
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Bybit-USD"); }
        }

        #endregion

        #region Deribit

        private async Task FetchDeribitAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://www.deribit.com/api/v2/public/ticker?instrument_name=BTC-PERPETUAL", ct);
                if (res.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("result", out var result))
                    {
                        decimal oi = 0;
                        if (result.TryGetProperty("open_interest", out var oiEl)) oi = oiEl.GetDecimal();

                        if (result.TryGetProperty("current_funding", out var cfEl))
                        {
                            var rate = cfEl.GetDecimal() * 100;
                            lock (current) current.Add(new FundingData(rate, oi, "Deribit"));
                        }
                        
                        if (result.TryGetProperty("funding_8h", out var f8hEl))
                        {
                            var rate = f8hEl.GetDecimal() * 100;
                            lock (predicted) predicted.Add(new FundingData(rate, oi, "Deribit"));
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Deribit"); }
        }

        #endregion

        #region Huobi/HTX

        private async Task FetchHuobiUsdAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://api.hbdm.com/swap-api/v1/swap_funding_rate?contract_code=BTC-USD", ct);
                if (res.IsSuccessStatusCode)
                {
                    var json = await res.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(json);
                    
                    if (doc.RootElement.TryGetProperty("data", out var data))
                    {
                        if (data.TryGetProperty("funding_rate", out var rateEl))
                        {
                            if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            {
                                rate *= 100;
                                lock (current) current.Add(new FundingData(rate, "Huobi-USD"));
                                lock (predicted) predicted.Add(new FundingData(rate, "Huobi-USD"));
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Huobi-USD"); }
        }

        private async Task FetchHuobiUsdtAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://api.hbdm.com/linear-swap-api/v1/swap_funding_rate?contract_code=BTC-USDT", ct);
                if (res.IsSuccessStatusCode)
                {
                    var json = await res.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(json);
                    
                    if (doc.RootElement.TryGetProperty("data", out var data))
                    {
                        if (data.TryGetProperty("funding_rate", out var rateEl))
                        {
                            if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            {
                                rate *= 100;
                                lock (current) current.Add(new FundingData(rate, "Huobi-USDT"));
                                lock (predicted) predicted.Add(new FundingData(rate, "Huobi-USDT"));
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Huobi-USDT"); }
        }

        #endregion

        #region Hyperliquid

        private async Task FetchHyperliquidAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var metaRequest = new HttpRequestMessage(HttpMethod.Post, "https://api.hyperliquid.xyz/info");
                metaRequest.Content = new StringContent("{\"type\":\"metaAndAssetCtxs\"}", Encoding.UTF8, "application/json");
                
                var metaRes = await CreateClient().SendAsync(metaRequest, ct);
                if (metaRes.IsSuccessStatusCode)
                {
                    var json = await metaRes.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(json);
                    
                    if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 1)
                    {
                        var btcIndex = -1;
                        var meta = doc.RootElement[0];
                        var assetCtxs = doc.RootElement[1];

                        if (meta.ValueKind == JsonValueKind.Object &&
                            meta.TryGetProperty("universe", out var universe) &&
                            universe.ValueKind == JsonValueKind.Array)
                        {
                            var idx = 0;
                            foreach (var coin in universe.EnumerateArray())
                            {
                                if (coin.TryGetProperty("name", out var nameEl) &&
                                    string.Equals(nameEl.GetString(), "BTC", StringComparison.OrdinalIgnoreCase))
                                {
                                    btcIndex = idx;
                                    break;
                                }
                                idx++;
                            }
                        }

                        if (assetCtxs.ValueKind == JsonValueKind.Array && assetCtxs.GetArrayLength() > 0)
                        {
                            if (btcIndex < 0 || btcIndex >= assetCtxs.GetArrayLength())
                            {
                                btcIndex = 0;
                            }

                            var btcCtx = assetCtxs[btcIndex];
                            if (btcCtx.TryGetProperty("funding", out var fundingEl) &&
                                decimal.TryParse(fundingEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            {
                                rate *= 8 * 100;
                                lock (predicted) predicted.Add(new FundingData(rate, "Hyperliquid"));
                            }
                        }
                    }
                }

                var startTime = DateTimeOffset.UtcNow.AddHours(-2).ToUnixTimeMilliseconds();
                var histRequest = new HttpRequestMessage(HttpMethod.Post, "https://api.hyperliquid.xyz/info");
                histRequest.Content = new StringContent($"{{\"type\":\"fundingHistory\",\"coin\":\"BTC\",\"startTime\":{startTime}}}", Encoding.UTF8, "application/json");
                
                var histRes = await CreateClient().SendAsync(histRequest, ct);
                if (histRes.IsSuccessStatusCode)
                {
                    var json = await histRes.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(json);

                    if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 0)
                    {
                        JsonElement? lastEntry = null;
                        foreach (var entry in doc.RootElement.EnumerateArray())
                        {
                            lastEntry = entry;
                        }

                        if (lastEntry.HasValue && lastEntry.Value.TryGetProperty("fundingRate", out var fundingEl))
                        {
                            if (decimal.TryParse(fundingEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                            {
                                rate *= 8 * 100;
                                lock (current) current.Add(new FundingData(rate, "Hyperliquid"));
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Hyperliquid"); }
        }

        #endregion

        #region Kraken

        private async Task FetchKrakenUsdtAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                decimal lastRelativeRate = 0;
                decimal lastFundingRate = 0;
                
                var histRes = await CreateClient().GetAsync("https://futures.kraken.com/derivatives/api/v3/historical-funding-rates?symbol=PF_XBTUSD", ct);
                if (histRes.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await histRes.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("rates", out var rates) && rates.GetArrayLength() > 0)
                    {
                        JsonElement? lastEntry = null;
                        foreach (var r in rates.EnumerateArray()) { lastEntry = r; }

                        if (lastEntry.HasValue)
                        {
                            if (lastEntry.Value.TryGetProperty("relativeFundingRate", out var relEl) && relEl.ValueKind == JsonValueKind.Number)
                            {
                                lastRelativeRate = relEl.GetDecimal();
                                var rate = lastRelativeRate * 8 * 100;
                                lock (current) current.Add(new FundingData(rate, "Kraken-PF"));
                            }
                            if (lastEntry.Value.TryGetProperty("fundingRate", out var fundEl) && fundEl.ValueKind == JsonValueKind.Number)
                            {
                                lastFundingRate = fundEl.GetDecimal();
                            }
                        }
                    }
                }
                
                var tickerRes = await CreateClient().GetAsync("https://futures.kraken.com/derivatives/api/v3/tickers", ct);
                if (tickerRes.IsSuccessStatusCode && lastFundingRate != 0)
                {
                    using var doc = JsonDocument.Parse(await tickerRes.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("tickers", out var tickers))
                    {
                        foreach (var ticker in tickers.EnumerateArray())
                        {
                            if (ticker.TryGetProperty("symbol", out var sym) && sym.GetString() == "PF_XBTUSD")
                            {
                                if (ticker.TryGetProperty("fundingRatePrediction", out var predEl) && predEl.ValueKind == JsonValueKind.Number)
                                {
                                    var fundingRatePred = predEl.GetDecimal();
                                    var conversionRatio = lastRelativeRate / lastFundingRate;
                                    var relativeRatePred = fundingRatePred * conversionRatio;
                                    var rate = relativeRatePred * 8 * 100;
                                    lock (predicted) predicted.Add(new FundingData(rate, "Kraken-PF"));
                                }
                                break;
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Kraken-PF"); }
        }

        private async Task FetchKrakenUsdAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                decimal lastRelativeRate = 0;
                decimal lastFundingRate = 0;
                
                var histRes = await CreateClient().GetAsync("https://futures.kraken.com/derivatives/api/v3/historical-funding-rates?symbol=PI_XBTUSD", ct);
                if (histRes.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await histRes.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("rates", out var rates) && rates.GetArrayLength() > 0)
                    {
                        JsonElement? lastEntry = null;
                        foreach (var r in rates.EnumerateArray()) { lastEntry = r; }

                        if (lastEntry.HasValue)
                        {
                            if (lastEntry.Value.TryGetProperty("relativeFundingRate", out var relEl) && relEl.ValueKind == JsonValueKind.Number)
                            {
                                lastRelativeRate = relEl.GetDecimal();
                                var rate = lastRelativeRate * 8 * 100;
                                lock (current) current.Add(new FundingData(rate, "Kraken-PI"));
                            }
                            if (lastEntry.Value.TryGetProperty("fundingRate", out var fundEl) && fundEl.ValueKind == JsonValueKind.Number)
                            {
                                lastFundingRate = fundEl.GetDecimal();
                            }
                        }
                    }
                }
                
                var tickerRes = await CreateClient().GetAsync("https://futures.kraken.com/derivatives/api/v3/tickers", ct);
                if (tickerRes.IsSuccessStatusCode && lastFundingRate != 0)
                {
                    using var doc = JsonDocument.Parse(await tickerRes.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.TryGetProperty("tickers", out var tickers))
                    {
                        foreach (var ticker in tickers.EnumerateArray())
                        {
                            if (ticker.TryGetProperty("symbol", out var sym) && sym.GetString() == "PI_XBTUSD")
                            {
                                if (ticker.TryGetProperty("fundingRatePrediction", out var predEl) && predEl.ValueKind == JsonValueKind.Number)
                                {
                                    var fundingRatePred = predEl.GetDecimal();
                                    var conversionRatio = lastRelativeRate / lastFundingRate;
                                    var relativeRatePred = fundingRatePred * conversionRatio;
                                    var rate = relativeRatePred * 8 * 100;
                                    lock (predicted) predicted.Add(new FundingData(rate, "Kraken-PI"));
                                }
                                break;
                            }
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "Kraken-PI"); }
        }

        #endregion

        #region OKX

        private async Task FetchOkxUsdtAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP", ct);
                if (res.IsSuccessStatusCode)
                {
                    var json = await res.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(json);
                    if (doc.RootElement.TryGetProperty("data", out var data))
                    {
                        foreach (var item in data.EnumerateArray())
                        {
                            if (item.TryGetProperty("fundingRate", out var rateEl))
                            {
                                if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                                {
                                    rate *= 100;
                                    lock (current) current.Add(new FundingData(rate, "OKX-USDT"));
                                    lock (predicted) predicted.Add(new FundingData(rate, "OKX-USDT"));
                                }
                            }
                            break;
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "OKX-USDT"); }
        }

        private async Task FetchOkxUsdAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USD-SWAP", ct);
                if (res.IsSuccessStatusCode)
                {
                    var json = await res.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(json);
                    if (doc.RootElement.TryGetProperty("data", out var data))
                    {
                        foreach (var item in data.EnumerateArray())
                        {
                            if (item.TryGetProperty("fundingRate", out var rateEl))
                            {
                                if (decimal.TryParse(rateEl.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate))
                                {
                                    rate *= 100;
                                    lock (current) current.Add(new FundingData(rate, "OKX-USD"));
                                    lock (predicted) predicted.Add(new FundingData(rate, "OKX-USD"));
                                }
                            }
                            break;
                        }
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "OKX-USD"); }
        }

        #endregion

        #region WOO X

        private async Task FetchWooXAsync(List<FundingData> current, List<FundingData> predicted, CancellationToken ct)
        {
            try
            {
                var res = await CreateClient().GetAsync("https://api.woo.org/v1/public/funding_rate/PERP_BTC_USDT", ct);
                if (res.IsSuccessStatusCode)
                {
                    var json = await res.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(json);
                    
                    if (doc.RootElement.TryGetProperty("last_funding_rate", out var lastRateEl))
                    {
                        var rate = lastRateEl.GetDecimal() * 100;
                        lock (current) current.Add(new FundingData(rate, "WooX"));
                    }
                    
                    if (doc.RootElement.TryGetProperty("est_funding_rate", out var estRateEl))
                    {
                        var rate = estRateEl.GetDecimal() * 100;
                        lock (predicted) predicted.Add(new FundingData(rate, "WooX"));
                    }
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Failed to fetch funding rate from {Exchange}", "WooX"); }
        }

        #endregion
    }
}
