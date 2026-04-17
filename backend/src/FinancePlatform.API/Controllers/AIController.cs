using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Text.RegularExpressions;
using FinancePlatform.API.Services;
using FinancePlatform.API.Auth;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;

namespace FinancePlatform.API.Controllers
{
    [ApiController]
    [Route("api/ai")]
    [EnableRateLimiting("ai-chat")]
    public class AIController : ControllerBase
    {
        private readonly IAIAgentService _aiService;
        private readonly TradingExpertService _expertService;
        private readonly FundingRateService _fundingService;
        private readonly NpgsqlDataSource _db;

        private static volatile bool _guestTableEnsured;

        /// <summary>Blocked trading/analysis topics for guest users.</summary>
        private static readonly string[] _blockedGuestTopics = new[]
        {
            "analiz", "analysis", "backtest", "trade", "entry", "signal", "sinyal",
            "fiyat", "price", "btc", "eth", "usdt", "coin", "kripto", "crypto",
            "elliott", "smc", "order block", "fibonacci", "scalp", "swing",
            "long", "short", "leverage", "margin", "futures", "spot",
            "indicator", "rsi", "macd", "bollinger", "moving average",
            "destek", "direnc", "support", "resistance", "trend",
            "mum", "candle", "doji", "hammer", "engulfing",
            "tp", "sl", "take profit", "stop loss", "risk"
        };

        public AIController(
            IAIAgentService aiService,
            TradingExpertService expertService,
            FundingRateService fundingService,
            NpgsqlDataSource db)
        {
            _aiService = aiService;
            _expertService = expertService;
            _fundingService = fundingService;
            _db = db;
        }

        /// <summary>Get client IP, considering X-Forwarded-For for reverse proxies.</summary>
        private string GetClientIp()
        {
            var forwarded = HttpContext.Request.Headers["X-Forwarded-For"].FirstOrDefault();
            if (!string.IsNullOrEmpty(forwarded))
                return forwarded.Split(',')[0].Trim();
            return HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        }

        /// <summary>Check if the current request is from an authenticated user.</summary>
        private bool IsAuthenticated()
        {
            return User?.Identity?.IsAuthenticated == true;
        }

        /// <summary>
        /// Enforce guest limit: 1 question per IP per day, only plan/pricing topics allowed.
        /// Persisted to PostgreSQL so limits survive restarts.
        /// Returns null if allowed, or an IActionResult to return immediately.
        /// </summary>
        private async Task<IActionResult?> EnforceGuestLimitAsync(string message, CancellationToken ct)
        {
            if (IsAuthenticated()) return null; // Authenticated users → no limit

            var ip = GetClientIp();

            // Topic filter — block trading/analysis topics for guests
            var msgLower = message.ToLowerInvariant();
            if (_blockedGuestTopics.Any(t => msgLower.Contains(t)))
            {
                return Ok(new
                {
                    reply = "Bu tur teknik sorular icin uye olmaniz gerekiyor! u2Algo'da uye olarak sinirsiz AI analiz, backtest, sinyal ve daha fazlasina erisebilirsiniz.\n\nBize planlarimiz, ozelliklerimiz veya uyelik hakkinda sorular sorabilirsiniz.\n\n---\n\nYou need to sign up for technical questions like this! As a u2Algo member, you get unlimited AI analysis, backtesting, signals and more.\n\nYou can ask us about our plans, features, or membership.",
                    agent = "u2Algo Guide",
                    ageGroup = "adults",
                    guestMode = true,
                    isGuestRestricted = true,
                    disclaimer = "Sign up at /auth for full access."
                });
            }

            await using var conn = await _db.OpenConnectionAsync(ct);
            await EnsureGuestTableAsync(conn, ct);

            // Try to claim the free question (INSERT fails if IP already used today)
            const string claimSql = """
                INSERT INTO guest_ai_question (ip_address)
                SELECT @ip
                WHERE NOT EXISTS (
                    SELECT 1 FROM guest_ai_question
                    WHERE ip_address = @ip AND asked_at >= CURRENT_DATE
                )
                RETURNING id
                """;
            await using var cmd = new NpgsqlCommand(claimSql, conn);
            cmd.Parameters.AddWithValue("ip", ip);
            var result = await cmd.ExecuteScalarAsync(ct);

            if (result is null)
            {
                return StatusCode(429, new
                {
                    error = "guest_limit_reached",
                    message = "You've used your free question. Sign up for unlimited access!",
                    messagetr = "Ucretsiz soru hakkinizi kullandiniz. Sinirsiz erisim icin uye olun!",
                    signupUrl = "/auth"
                });
            }

            return null;
        }

        private static async Task EnsureGuestTableAsync(NpgsqlConnection conn, CancellationToken ct)
        {
            if (_guestTableEnsured) return;

            const string ddl = """
                CREATE TABLE IF NOT EXISTS guest_ai_question (
                    id BIGSERIAL PRIMARY KEY,
                    ip_address TEXT NOT NULL,
                    asked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                CREATE INDEX IF NOT EXISTS idx_guest_ai_ip_date
                    ON guest_ai_question (ip_address, asked_at);
                """;
            await using var cmd = new NpgsqlCommand(ddl, conn);
            await cmd.ExecuteNonQueryAsync(ct);
            _guestTableEnsured = true;
        }

        /// <summary>Kids chat — "Grandmaster Owl" for children's education.</summary>
        [HttpPost("chat")]
        public async Task<IActionResult> Chat([FromBody] ChatRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Message))
                return BadRequest("Message cannot be empty.");

            // Guest limit enforcement
            var guestBlock = await EnforceGuestLimitAsync(request.Message, default);
            if (guestBlock != null) return guestBlock;

            var marketSummary = await _fundingService.GetRecentMarketSummary();
            var response = await _aiService.GetResponseAsync(request.Message, marketSummary);

            return Ok(new { reply = response });
        }

        /// <summary>
        /// Expert chat — age-group-aware AI trading expert.
        /// Kids get "Grandmaster Owl", teens get "Coach Alpha", adults get "u2Algo Expert".
        /// Guest users: 1 question per IP, only plan/pricing topics.
        /// </summary>
        [HttpPost("expert")]
        public async Task<IActionResult> ExpertChat([FromBody] ExpertChatRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Message))
                return BadRequest(new { error = "Message cannot be empty." });

            // Guest limit enforcement
            var guestBlock = await EnforceGuestLimitAsync(request.Message, default);
            if (guestBlock != null) return guestBlock;

            var validAgeGroups = new[] { "kids", "teens", "adults" };
            var ageGroup = Array.Exists(validAgeGroups, x => x == (request.AgeGroup ?? "adults"))
                ? request.AgeGroup ?? "adults"
                : "adults";

            var validStyles = new[] { "scalper", "swing", "position" };
            var tradingStyle = Array.Exists(validStyles, x => x == (request.TradingStyle ?? "swing"))
                ? request.TradingStyle ?? "swing"
                : "swing";

            var marketSummary = await _fundingService.GetRecentMarketSummary();

            // Enrich context with symbol-specific data if a trading pair is detected
            var enrichedContext = marketSummary ?? "";
            var symbolMatch = Regex.Match(
                request.Message,
                @"\b([A-Z]{2,10}(?:USDT|USD|BUSD|USDC))\b",
                RegexOptions.IgnoreCase);
            var timeframeMatch = Regex.Match(
                request.Message,
                @"\b(\d{1,2}[mhHdDwW]|1[mhd]|4h|15m|30m|1d|1w)\b",
                RegexOptions.IgnoreCase);

            if (symbolMatch.Success)
            {
                var sym = symbolMatch.Value.ToUpperInvariant();
                var tf = timeframeMatch.Success ? timeframeMatch.Value.ToLower() : "4h";
                enrichedContext += $"\n\nDETECTED SYMBOL: {sym} | TIMEFRAME: {tf}";

                try
                {
                    var (fundingRate, fetchedAt) = await _fundingService.GetSymbolFundingRateAsync(sym, default);
                    enrichedContext += $"\nFUNDING RATE ({sym}): {fundingRate:P4} (fetched: {fetchedAt:u})";
                }
                catch (Exception ex)
                {
                    // Symbol funding not available — non-critical, proceed without it
                    System.Diagnostics.Debug.WriteLine($"Funding rate fetch failed for {sym}: {ex.Message}");
                }
            }

            var response = await _expertService.GetExpertResponseAsync(
                request.Message, enrichedContext, ageGroup, tradingStyle);

            var styleEmoji = tradingStyle switch
            {
                "scalper" => "⚡",
                "position" => "🏦",
                _ => "📊",
            };
            var agentName = ageGroup switch
            {
                "kids" => "Grandmaster Owl 🦉",
                "teens" => "Coach Alpha 📊",
                _ => $"u2Algo {tradingStyle.Substring(0,1).ToUpper()}{tradingStyle.Substring(1)} {styleEmoji}",
            };

            return Ok(new
            {
                reply = response,
                agent = agentName,
                ageGroup,
                disclaimer = "This is for educational purposes only and does NOT constitute investment advice.",
            });
        }

        /// <summary>
        /// Analyze a specific symbol — combines SMC + Elliott Wave + S/R data.
        /// Premium feature with detailed technical analysis.
        /// </summary>
        [HttpPost("analyze")]
        [Authorize]
        public async Task<IActionResult> AnalyzeSymbol([FromBody] AnalyzeRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Symbol))
                return BadRequest(new { error = "Symbol is required." });

            var marketSummary = await _fundingService.GetRecentMarketSummary();

            var analysisPrompt = $@"Provide a detailed SMC + Elliott Wave analysis for {request.Symbol} on the {request.Timeframe ?? "4h"} timeframe.

Include:
1. Current market structure (bullish/bearish/ranging)
2. Key Order Blocks and their status
3. Fair Value Gaps that need filling
4. Current Elliott Wave count
5. Potential entry zones with stop loss and targets
6. Risk assessment

Market context: {marketSummary}";

            var response = await _expertService.GetExpertResponseAsync(analysisPrompt, null, "adults");

            return Ok(new
            {
                symbol = request.Symbol,
                timeframe = request.Timeframe ?? "4h",
                analysis = response,
                agent = "u2Algo Expert ⚡",
                disclaimer = "Educational analysis only — NOT investment advice. Always DYOR.",
            });
        }
    }

    public class ChatRequest
    {
        public required string Message { get; set; }
    }

    public class ExpertChatRequest
    {
        public required string Message { get; set; }
        public required string AgeGroup { get; set; }
        public required string TradingStyle { get; set; }
    }

    public class AnalyzeRequest
    {
        public required string Symbol { get; set; }
        public required string Timeframe { get; set; }
    }
}
