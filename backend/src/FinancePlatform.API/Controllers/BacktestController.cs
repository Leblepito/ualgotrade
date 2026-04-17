using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.Application.Interfaces;
using FinancePlatform.Domain.Models;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Authorization;
using System.Threading;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [EnableRateLimiting("backtest")]
    public class BacktestController : ControllerBase
    {
        private readonly IBacktestEngineService _backtestEngineService;
        private readonly AiSidecarClient _aiEngine;
        private readonly ILogger<BacktestController> _logger;

        /// <summary>Monthly return threshold (5%) for auto-saving winning setups.</summary>
        private const decimal MonthlyReturnThreshold = 5m;

        public BacktestController(
            IBacktestEngineService backtestEngineService,
            AiSidecarClient aiEngine,
            ILogger<BacktestController> logger)
        {
            _backtestEngineService = backtestEngineService;
            _aiEngine = aiEngine;
            _logger = logger;
        }

        [Authorize]
        [HttpPost("run")]
        public async Task<IActionResult> RunBacktest([FromBody] BacktestRequest request, CancellationToken ct)
        {
            try
            {
                if (request == null)
                    return BadRequest(new { error = "Request body is required" });

                PostgresAuthRepository authRepo;
                try
                {
                    authRepo = HttpContext.RequestServices.GetRequiredService<PostgresAuthRepository>();
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "PostgresAuthRepository not available for backtest entitlement check");
                    return StatusCode(503, new
                    {
                        error = "Backtest entitlement tracking is unavailable. Configure Postgres to enable plan-based limits.",
                        hint = "Set ConnectionStrings:Postgres, POSTGRES_CONNECTION_STRING, or DATABASE_URL."
                    });
                }

                var userId = AuthService.GetUserId(User);
                var (planCode, _, maxBacktestsPerDay) = await authRepo.GetEntitlementAsync(userId, ct);
                if (maxBacktestsPerDay <= 0)
                {
                    return StatusCode(403, new
                    {
                        error = "Backtests are available on Pro/Premium plans.",
                        plan = planCode
                    });
                }

                var sinceUtc = DateTime.UtcNow.Date;
                var usedToday = await authRepo.CountBacktestRunsSinceAsync(userId, sinceUtc, ct);
                if (usedToday >= maxBacktestsPerDay)
                {
                    return StatusCode(429, new
                    {
                        error = $"Daily backtest limit reached ({maxBacktestsPerDay}).",
                        used = usedToday,
                        limit = maxBacktestsPerDay
                    });
                }

                await authRepo.RecordBacktestRunAsync(userId, ct);
                var result = await _backtestEngineService.RunBacktestAsync(request);

                // Auto-save winning setups with >10% monthly return
                try
                {
                    await TrySaveTopSetupAsync(authRepo, userId, request, result, ct);
                }
                catch (Exception ex)
                {
                    // Don't fail the request if auto-save fails — just log
                    _logger.LogWarning(ex, "Failed to auto-save top backtest setup for user {UserId}", userId);
                }

                return Ok(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
            // All other exceptions propagate to ExceptionHandlerMiddleware
            // which sanitizes the response (generic message in production, details in dev)
        }

        /// <summary>
        /// AI Engine indicator-backtest proxy — runs backtest using AI Engine's advanced indicator engine.
        /// Free: 3/day, Pro: unlimited. Rate limited: 5/min.
        /// </summary>
        [Authorize]
        [HttpPost("indicator-backtest")]
        public async Task<IActionResult> RunIndicatorBacktest([FromBody] JsonElement request, CancellationToken ct)
        {
            PostgresAuthRepository authRepo;
            try { authRepo = HttpContext.RequestServices.GetRequiredService<PostgresAuthRepository>(); }
            catch { return StatusCode(503, new { error = "Database unavailable." }); }

            var userId = AuthService.GetUserId(User);
            var (planCode, _, maxBacktestsPerDay) = await authRepo.GetEntitlementAsync(userId, ct);

            // Free tier: enforce daily limit
            if (planCode == "free")
            {
                var sinceUtc = DateTime.UtcNow.Date;
                var usedToday = await authRepo.CountBacktestRunsSinceAsync(userId, sinceUtc, ct);
                if (usedToday >= maxBacktestsPerDay)
                {
                    return StatusCode(429, new
                    {
                        error = $"Daily backtest limit reached ({maxBacktestsPerDay}). Upgrade to Pro for unlimited.",
                        used = usedToday,
                        limit = maxBacktestsPerDay,
                        upgrade = true
                    });
                }
            }

            await authRepo.RecordBacktestRunAsync(userId, ct);

            var result = await _aiEngine.RunIndicatorBacktestAsync(request);
            if (result is null)
            {
                return StatusCode(502, new { error = "AI Engine backtest unavailable. Please try again." });
            }

            // Audit log
            try
            {
                var auditService = HttpContext.RequestServices.GetService<IAuditService>();
                if (auditService != null)
                {
                    await auditService.LogAsync(userId, "backtest_indicator",
                        "backtest", null, null);
                }
            }
            catch { /* audit failure should not break backtest */ }

            _logger.LogInformation("Indicator backtest completed for user={UserId}, plan={Plan}", userId, planCode);
            return Ok(result);
        }

        /// <summary>
        /// Returns top-performing backtest setups that exceeded the monthly return threshold.
        /// Available to all authenticated users.
        /// </summary>
        [Authorize]
        [HttpGet("top-setups")]
        public async Task<IActionResult> GetTopSetups(
            [FromQuery] int limit = 50,
            [FromQuery] decimal minMonthly = MonthlyReturnThreshold,
            CancellationToken ct = default)
        {
            PostgresAuthRepository authRepo;
            try
            {
                authRepo = HttpContext.RequestServices.GetRequiredService<PostgresAuthRepository>();
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "PostgresAuthRepository not available for top-setups query");
                return StatusCode(503, new { error = "Database unavailable." });
            }

            if (limit < 1) limit = 1;
            if (limit > 200) limit = 200;

            var setups = await authRepo.GetTopBacktestSetupsAsync(limit, minMonthly, ct);

            // Map to API response (hide user_id, parse requestConfig)
            var response = setups.ConvertAll(s => new
            {
                s.Id,
                s.Symbol,
                s.Timeframe,
                s.StartDate,
                s.EndDate,
                s.InitialBalance,
                s.FinalBalance,
                s.TotalPnl,
                s.TotalPnlPercent,
                s.MonthlyReturn,
                s.WinRate,
                s.TotalTrades,
                s.MaxDrawdownPct,
                s.SharpeRatio,
                s.ProfitFactor,
                s.StrategyUsed,
                s.CreatedAt,
                RequestConfig = TryParseJson(s.RequestConfig),
            });

            return Ok(response);
        }

        // ── Auto-save logic ────────────────────────────────────────

        private async Task TrySaveTopSetupAsync(
            PostgresAuthRepository authRepo,
            Guid userId,
            BacktestRequest request,
            BacktestResult result,
            CancellationToken ct)
        {
            if (result.TotalTrades < 3)
                return; // Too few trades — not statistically meaningful

            // Calculate monthly return
            var durationDays = (result.EndDate - result.StartDate).TotalDays;
            if (durationDays < 7)
                return; // Too short — at least 1 week

            var months = (decimal)durationDays / 30m;
            if (months <= 0) return;

            var monthlyReturn = result.TotalPnLPercent / months;

            if (monthlyReturn < MonthlyReturnThreshold)
                return; // Below threshold

            var requestJson = JsonSerializer.Serialize(request, new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
                WriteIndented = false,
            });

            await authRepo.SaveTopBacktestSetupAsync(
                userId,
                result.Symbol,
                result.Timeframe,
                result.StartDate,
                result.EndDate,
                requestJson,
                result.InitialBalance,
                result.FinalBalance,
                result.TotalPnL,
                result.TotalPnLPercent,
                monthlyReturn,
                result.WinRate,
                result.TotalTrades,
                result.MaxDrawdownPercent,
                result.SharpeRatio,
                result.ProfitFactor,
                result.StrategyUsed,
                ct);

            _logger.LogInformation(
                "Auto-saved top backtest setup: user={UserId}, symbol={Symbol}, monthly={Monthly:F2}%, pnl={Pnl:F2}%",
                userId, result.Symbol, monthlyReturn, result.TotalPnLPercent);
        }

        private static object? TryParseJson(string json)
        {
            try { return JsonSerializer.Deserialize<object>(json); }
            catch { return json; } // Safe to swallow: returns raw string as fallback when JSON is malformed
        }

        // ── Existing endpoints ─────────────────────────────────────

        [HttpGet("strategies")]
        public IActionResult GetAvailableStrategies()
        {
            var indicators = new List<IndicatorInfo>
            {
                new IndicatorInfo
                {
                    Id = "support-resistance",
                    Name = "Support / Resistance",
                    Strategies = StrategyDefinitions.AvailableStrategies["support-resistance"],
                    DefaultParameters = new Dictionary<string, object>
                    {
                        { "atrLength", 50 },
                        { "multiplicativeFactor", 8.0 },
                        { "extendLast", 6 }
                    }
                },
                new IndicatorInfo
                {
                    Id = "market-structure",
                    Name = "Market Structure",
                    Strategies = StrategyDefinitions.AvailableStrategies["market-structure"],
                    DefaultParameters = new Dictionary<string, object>
                    {
                        { "zigZagLength", 7 },
                        { "fibFactor", 0.33 }
                    }
                },
                new IndicatorInfo
                {
                    Id = "elliott-wave",
                    Name = "Elliott Wave",
                    Strategies = StrategyDefinitions.AvailableStrategies["elliott-wave"],
                    DefaultParameters = new Dictionary<string, object>
                    {
                        { "length1", 4 },
                        { "length2", 8 },
                        { "length3", 16 },
                        { "useLength1", true },
                        { "useLength2", true },
                        { "useLength3", false }
                    }
                },
                new IndicatorInfo
                {
                    Id = "elliott-smc",
                    Name = "Elliott Wave + SMC",
                    Strategies = StrategyDefinitions.AvailableStrategies["elliott-smc"],
                    DefaultParameters = new Dictionary<string, object>
                    {
                        { "length1", 4 },
                        { "length2", 8 },
                        { "length3", 16 },
                        { "useLength1", true },
                        { "useLength2", true },
                        { "useLength3", false },
                        { "obLookback", 50 },
                        { "fvgLookback", 50 },
                        { "minConfidence", 0.55 },
                        { "minRiskReward", 1.5 }
                    }
                }
            };

            return Ok(indicators);
        }

        [HttpGet("symbols")]
        public IActionResult GetAvailableSymbols()
        {
            var symbols = new[]
            {
                new { id = "BTCUSDT", name = "Bitcoin / USDT", type = "spot" },
                new { id = "ETHUSDT", name = "Ethereum / USDT", type = "spot" },
                new { id = "SOLUSDT", name = "Solana / USDT", type = "spot" },
                new { id = "BNBUSDT", name = "BNB / USDT", type = "spot" },
                new { id = "XRPUSDT", name = "XRP / USDT", type = "spot" }
            };

            return Ok(symbols);
        }

        [HttpGet("timeframes")]
        public IActionResult GetAvailableTimeframes()
        {
            var timeframes = new[]
            {
                new { id = "1m",  name = "1 Minute",   minutes = 1     },
                new { id = "5m",  name = "5 Minutes",  minutes = 5     },
                new { id = "15m", name = "15 Minutes", minutes = 15    },
                new { id = "30m", name = "30 Minutes", minutes = 30    },
                new { id = "1h",  name = "1 Hour",     minutes = 60    },
                new { id = "2h",  name = "2 Hours",    minutes = 120   },
                new { id = "4h",  name = "4 Hours",    minutes = 240   },
                new { id = "8h",  name = "8 Hours",    minutes = 480   },
                new { id = "12h", name = "12 Hours",   minutes = 720   },
                new { id = "1d",  name = "1 Day",      minutes = 1440  },
                new { id = "1w",  name = "1 Week",     minutes = 10080 }
            };

            return Ok(timeframes);
        }

        [HttpGet("defaults")]
        public IActionResult GetDefaultSettings()
        {
            var defaults = new
            {
                symbol = "BTCUSDT",
                timeframe = "1h",
                startDate = DateTime.UtcNow.AddMonths(-3).ToString("yyyy-MM-dd"),
                endDate = DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-dd"),
                initialWallet = 1000,
                stopLossPercent = 2,
                takeProfitPercent = 4,
                makerFee = 0.1,
                takerFee = 0.1,
                positionSizePercent = 100,
                strategy = new
                {
                    indicatorType = "support-resistance",
                    signalType = "bounce",
                    parameters = new Dictionary<string, object>()
                }
            };

            return Ok(defaults);
        }
    }
}
