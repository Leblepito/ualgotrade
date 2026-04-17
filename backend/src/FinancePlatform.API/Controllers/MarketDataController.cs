using System;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Linq;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
using FinancePlatform.Application.Interfaces;
using FinancePlatform.Infrastructure.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace FinancePlatform.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class MarketDataController : ControllerBase
    {
        private readonly IMarketDataProvider _marketDataProvider;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly CoinGeckoMarketDataProvider _coinGecko;
        private readonly IMemoryCache _cache;

        public MarketDataController(
            IMarketDataProvider marketDataProvider,
            IHttpClientFactory httpClientFactory,
            CoinGeckoMarketDataProvider coinGecko,
            IMemoryCache cache)
        {
            _marketDataProvider = marketDataProvider;
            _httpClientFactory = httpClientFactory;
            _coinGecko = coinGecko;
            _cache = cache;
        }

        [HttpGet("{symbol}")]
        public async Task<IActionResult> GetCandles(
            [Required][RegularExpression(@"^[A-Z]{2,20}$")] string symbol,
            [FromQuery] string interval = "1h",
            [FromQuery] int limit = 500,
            [FromQuery] long? endTimeMs = null,
            [FromQuery] long? endTime = null)
        {
            long? effectiveEndTimeMs = endTimeMs ?? endTime;
            if (effectiveEndTimeMs.HasValue && effectiveEndTimeMs.Value > 0 && effectiveEndTimeMs.Value < 1_000_000_000_000)
            {
                return BadRequest(new
                {
                    error = "Invalid endTimeMs. Expected Unix time in milliseconds.",
                    received = effectiveEndTimeMs.Value,
                    hint = "If you have Unix seconds, multiply by 1000."
                });
            }

            try
            {
                var candles = await _marketDataProvider.GetKlinesAsync(symbol, interval, limit, effectiveEndTimeMs);
                var normalizedCandles = candles
                    .GroupBy(c => c.Timestamp)
                    .Select(g => g.Last())
                    .OrderBy(c => c.Timestamp)
                    .ToList();

                Response.Headers["Cache-Control"] = "no-store";

                var result = normalizedCandles.Select(c => new
                {
                    time = c.Timestamp / 1000,
                    timeMs = c.Timestamp,
                    open = c.Open,
                    high = c.High,
                    low = c.Low,
                    close = c.Close,
                    volume = c.Volume
                });
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(502, new { error = "Failed to fetch market data", detail = ex.Message, symbol, interval });
            }
        }

        private static readonly string[] PriceMirrors = new[]
        {
            "https://data-api.binance.vision",
            "https://api.binance.com",
            "https://api1.binance.com",
        };

        /// <summary>Get latest price for a symbol (cached 5 seconds).</summary>
        [HttpGet("price/{symbol}")]
        [ProducesResponseType(200)]
        [ProducesResponseType(502)]
        public async Task<IActionResult> GetLatestPrice([Required][RegularExpression(@"^[A-Z]{2,20}$")] string symbol)
        {
            var upperSymbol = symbol.ToUpperInvariant();
            var cacheKey = $"price:{upperSymbol}";

            // Return cached price if available (5-second TTL reduces external API load)
            if (_cache.TryGetValue(cacheKey, out object? cached) && cached != null)
            {
                Response.Headers["X-Data-Source"] = "cache";
                return Ok(cached);
            }

            var httpClient = _httpClientFactory.CreateClient();

            // Try Binance mirrors (data-api.binance.vision first — no geo-restriction)
            foreach (var mirror in PriceMirrors)
            {
                try
                {
                    var url = $"{mirror}/api/v3/ticker/price?symbol={upperSymbol}";
                    var response = await httpClient.GetAsync(url);

                    if (!response.IsSuccessStatusCode)
                        continue;

                    var json = await response.Content.ReadAsStringAsync();
                    using var doc = JsonDocument.Parse(json);
                    var priceString = doc.RootElement.GetProperty("price").GetString();
                    if (priceString != null)
                    {
                        var price = decimal.Parse(priceString, CultureInfo.InvariantCulture);
                        var result = new
                        {
                            symbol = upperSymbol,
                            price,
                            time = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                            source = "binance"
                        };
                        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(5));
                        Response.Headers["X-Data-Source"] = mirror;
                        return Ok(result);
                    }
                }
                catch (Exception)
                {
                    // Mirror failed — fall through to next mirror or CoinGecko
                }
            }

            // All Binance mirrors failed — try CoinGecko (cache longer — 30 seconds)
            var cgPrice = await _coinGecko.GetLatestPriceAsync(upperSymbol);
            if (cgPrice.HasValue)
            {
                var result = new
                {
                    symbol = upperSymbol,
                    price = cgPrice.Value,
                    time = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                    source = "coingecko"
                };
                _cache.Set(cacheKey, result, TimeSpan.FromSeconds(30));
                Response.Headers["X-Data-Source"] = "coingecko";
                return Ok(result);
            }

            return Problem("Unable to fetch price from any data source.");
        }
    }
}
