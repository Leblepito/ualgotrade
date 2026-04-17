using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using FinancePlatform.Application.Interfaces;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.Infrastructure.Services
{
    public class BinanceMarketDataProvider : IMarketDataProvider
    {
        private readonly HttpClient _httpClient;
        private readonly CoinGeckoMarketDataProvider _coinGecko;
        private readonly ILogger<BinanceMarketDataProvider> _logger;

        /// <summary>
        /// Binance API mirrors ordered by reliability.
        /// data-api.binance.vision is CDN-backed and has no geo-restrictions (no 451/403).
        /// </summary>
        private static readonly string[] Mirrors = new[]
        {
            "https://data-api.binance.vision",
            "https://api.binance.com",
            "https://api1.binance.com",
            "https://api2.binance.com",
            "https://api3.binance.com",
        };

        public BinanceMarketDataProvider(
            HttpClient httpClient,
            CoinGeckoMarketDataProvider coinGecko,
            ILogger<BinanceMarketDataProvider> logger,
            IConfiguration configuration)
        {
            _httpClient = httpClient;
            _coinGecko = coinGecko;
            _logger = logger;
        }

        public async Task<List<Candle>> GetKlinesAsync(string symbol, string interval, int limit = 500, long? endTime = null)
        {
            var query = $"/api/v3/klines?symbol={symbol.ToUpper()}&interval={interval}&limit={limit}";
            if (endTime.HasValue)
            {
                query += $"&endTime={endTime.Value}";
            }

            foreach (var mirror in Mirrors)
            {
                var url = $"{mirror}{query}";
                HttpResponseMessage response;
                try
                {
                    response = await _httpClient.GetAsync(url);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning("Binance [{Mirror}]: Request failed: {Message}", mirror, ex.Message);
                    continue;
                }

                if (response.IsSuccessStatusCode)
                {
                    var json = await response.Content.ReadAsStringAsync();
                    return ParseBinanceResponse(json);
                }

                var statusCode = (int)response.StatusCode;

                if (statusCode == 451 || statusCode == 403)
                {
                    _logger.LogWarning("Binance [{Mirror}]: {StatusCode} for {Symbol}, trying next mirror", mirror, statusCode, symbol);
                    continue;
                }

                if (statusCode == 429 || statusCode >= 500)
                {
                    _logger.LogWarning("Binance [{Mirror}]: {StatusCode} for {Symbol}, trying next mirror", mirror, statusCode, symbol);
                    await Task.Delay(500);
                    continue;
                }

                _logger.LogWarning("Binance [{Mirror}]: Unexpected {StatusCode} for {Symbol}, trying next mirror", mirror, statusCode, symbol);
                continue;
            }

            _logger.LogWarning("Binance: All mirrors failed for {Symbol}, falling back to CoinGecko", symbol);
            return await _coinGecko.GetKlinesAsync(symbol, interval, limit, endTime);
        }

        private List<Candle> ParseBinanceResponse(string json)
        {
            try
            {
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;
                var candles = new List<Candle>();

                foreach (var element in root.EnumerateArray())
                {
                    if (element.ValueKind != JsonValueKind.Array || element.GetArrayLength() < 6)
                        continue;

                    var openTimeUnix = element[0].GetInt64();
                    if (!decimal.TryParse(element[1].GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var open) ||
                        !decimal.TryParse(element[2].GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var high) ||
                        !decimal.TryParse(element[3].GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var low) ||
                        !decimal.TryParse(element[4].GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var close) ||
                        !decimal.TryParse(element[5].GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var volume))
                    {
                        continue;
                    }

                    candles.Add(new Candle
                    {
                        Timestamp = openTimeUnix,
                        DateTime  = DateTimeOffset.FromUnixTimeMilliseconds(openTimeUnix).UtcDateTime,
                        Open      = open,
                        High      = high,
                        Low       = low,
                        Close     = close,
                        Volume    = volume
                    });
                }

                return candles;
            }
            catch (JsonException ex)
            {
                _logger.LogError(ex, "Failed to parse Binance kline response");
                return new List<Candle>();
            }
        }
    }
}
