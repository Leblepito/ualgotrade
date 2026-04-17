using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;
using Npgsql;
using System.Text.Json;

namespace FinancePlatform.API.Controllers
{
    /// <summary>
    /// Premium daily analysis with AI-generated entry zones.
    /// Disclaimer: NOT investment advice — educational/informational only.
    /// </summary>
    [ApiController]
    [Route("api/daily-analysis")]
    public class DailyAnalysisController : ControllerBase
    {
        private readonly NpgsqlDataSource? _db;
        private readonly IAIAgentService _aiService;

        public DailyAnalysisController(IAIAgentService aiService, NpgsqlDataSource? db = null)
        {
            _db = db;
            _aiService = aiService;
        }

        /// <summary>Get latest daily analyses (premium feature).</summary>
        [HttpGet]
        [Authorize]
        public async Task<IActionResult> GetAnalyses(
            [FromQuery] string? symbol = null,
            [FromQuery] int limit = 7,
            CancellationToken ct = default)
        {
            if (_db == null)
                return StatusCode(503, new { error = "Database not configured. Daily analysis requires PostgreSQL." });

            var userId = AuthService.GetUserId(User);

            // Check subscription tier
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var planCmd = conn.CreateCommand();
            planCmd.CommandText = @"
                SELECT COALESCE(us.plan_code, 'free')
                FROM app_user au
                LEFT JOIN user_subscription us ON us.user_id = au.id AND us.is_active = true
                WHERE au.id = $1";
            planCmd.Parameters.AddWithValue(userId);
            var planCode = (await planCmd.ExecuteScalarAsync(ct) as string) ?? "free";

            // Free users get teaser (latest 1 with blurred entry zones)
            var isFree = planCode == "free";
            var effectiveLimit = isFree ? 1 : limit;

            await using var cmd = conn.CreateCommand();
            var sql = @"
                SELECT id, symbol, timeframe, analysis_date,
                       smc_bias, order_blocks, breaker_blocks, fair_value_gaps,
                       liquidity_pools, elliott_wave_count, elliott_trend,
                       entry_zones, risk_level, summary_json, ai_commentary,
                       required_plan, created_at
                FROM daily_analysis
                WHERE is_published = true";

            cmd.Parameters.AddWithValue(effectiveLimit);

            if (!string.IsNullOrEmpty(symbol))
            {
                sql += " AND symbol = $2";
                cmd.Parameters.AddWithValue(symbol);
            }

            sql += " ORDER BY analysis_date DESC LIMIT $1";
            cmd.CommandText = sql;

            var analyses = new List<object>();
            NpgsqlDataReader reader;
            try
            {
                reader = await cmd.ExecuteReaderAsync(ct);
            }
            catch (PostgresException ex) when (ex.SqlState == "42P01")
            {
                // daily_analysis table does not exist yet — return empty
                return Ok(new
                {
                    analyses,
                    userPlan = planCode,
                    disclaimer = "This analysis is for educational purposes only and does NOT constitute investment advice. Always do your own research (DYOR).",
                });
            }

            await using (reader)
            while (await reader.ReadAsync(ct))
            {
                var requiredPlan = reader.IsDBNull(15) ? "premium" : reader.GetString(15);
                var hasAccess = requiredPlan == "free" ||
                                (requiredPlan == "pro" && (planCode == "pro" || planCode == "premium")) ||
                                (requiredPlan == "premium" && planCode == "premium");

                analyses.Add(new
                {
                    id = reader.GetGuid(0),
                    symbol = reader.GetString(1),
                    timeframe = reader.GetString(2),
                    analysisDate = reader.GetDateTime(3),
                    smcBias = reader.IsDBNull(4) ? null : reader.GetString(4),
                    orderBlocks = hasAccess && !reader.IsDBNull(5)
                        ? JsonSerializer.Deserialize<object>(reader.GetString(5)) : null,
                    breakerBlocks = hasAccess && !reader.IsDBNull(6)
                        ? JsonSerializer.Deserialize<object>(reader.GetString(6)) : null,
                    fairValueGaps = hasAccess && !reader.IsDBNull(7)
                        ? JsonSerializer.Deserialize<object>(reader.GetString(7)) : null,
                    liquidityPools = hasAccess && !reader.IsDBNull(8)
                        ? JsonSerializer.Deserialize<object>(reader.GetString(8)) : null,
                    elliottWaveCount = hasAccess && !reader.IsDBNull(9)
                        ? JsonSerializer.Deserialize<object>(reader.GetString(9)) : null,
                    elliottTrend = reader.IsDBNull(10) ? null : reader.GetString(10),
                    entryZones = hasAccess && !reader.IsDBNull(11)
                        ? JsonSerializer.Deserialize<object>(reader.GetString(11)) : null,
                    riskLevel = reader.IsDBNull(12) ? "medium" : reader.GetString(12),
                    summary = !reader.IsDBNull(13)
                        ? JsonSerializer.Deserialize<object>(reader.GetString(13)) : null,
                    aiCommentary = hasAccess && !reader.IsDBNull(14) ? reader.GetString(14) : null,
                    requiredPlan,
                    hasAccess,
                    isBlurred = !hasAccess,
                    createdAt = reader.GetDateTime(16),
                });
            }

            return Ok(new
            {
                analyses,
                userPlan = planCode,
                disclaimer = "This analysis is for educational purposes only and does NOT constitute investment advice. Always do your own research (DYOR).",
            });
        }

        /// <summary>Get a specific daily analysis by ID.</summary>
        [HttpGet("{id}")]
        [Authorize]
        public async Task<IActionResult> GetAnalysisById(Guid id, CancellationToken ct)
        {
            if (_db == null)
                return StatusCode(503, new { error = "Database not configured." });

            var userId = AuthService.GetUserId(User);

            await using var conn = await _db.OpenConnectionAsync(ct);

            // Get user plan
            await using var planCmd = conn.CreateCommand();
            planCmd.CommandText = @"
                SELECT COALESCE(us.plan_code, 'free')
                FROM app_user au
                LEFT JOIN user_subscription us ON us.user_id = au.id AND us.is_active = true
                WHERE au.id = $1";
            planCmd.Parameters.AddWithValue(userId);
            var planCode = (await planCmd.ExecuteScalarAsync(ct) as string) ?? "free";

            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT id, symbol, timeframe, analysis_date,
                       smc_bias, order_blocks, breaker_blocks, fair_value_gaps,
                       liquidity_pools, elliott_wave_count, elliott_trend,
                       entry_zones, risk_level, summary_json, ai_commentary,
                       required_plan, created_at
                FROM daily_analysis
                WHERE id = $1 AND is_published = true";
            cmd.Parameters.AddWithValue(id);

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return NotFound(new { error = "Analysis not found." });

            var requiredPlan = reader.IsDBNull(15) ? "premium" : reader.GetString(15);
            var hasAccess = requiredPlan == "free" ||
                            (requiredPlan == "pro" && (planCode == "pro" || planCode == "premium")) ||
                            (requiredPlan == "premium" && planCode == "premium");

            if (!hasAccess)
                return Ok(new
                {
                    id = reader.GetGuid(0),
                    symbol = reader.GetString(1),
                    analysisDate = reader.GetDateTime(3),
                    smcBias = reader.IsDBNull(4) ? null : reader.GetString(4),
                    riskLevel = reader.IsDBNull(12) ? "medium" : reader.GetString(12),
                    hasAccess = false,
                    isBlurred = true,
                    requiredPlan,
                    upgradeMessage = $"Upgrade to {requiredPlan} plan to access full analysis with entry zones.",
                });

            return Ok(new
            {
                id = reader.GetGuid(0),
                symbol = reader.GetString(1),
                timeframe = reader.GetString(2),
                analysisDate = reader.GetDateTime(3),
                smcBias = reader.IsDBNull(4) ? null : reader.GetString(4),
                orderBlocks = !reader.IsDBNull(5) ? JsonSerializer.Deserialize<object>(reader.GetString(5)) : null,
                breakerBlocks = !reader.IsDBNull(6) ? JsonSerializer.Deserialize<object>(reader.GetString(6)) : null,
                fairValueGaps = !reader.IsDBNull(7) ? JsonSerializer.Deserialize<object>(reader.GetString(7)) : null,
                liquidityPools = !reader.IsDBNull(8) ? JsonSerializer.Deserialize<object>(reader.GetString(8)) : null,
                elliottWaveCount = !reader.IsDBNull(9) ? JsonSerializer.Deserialize<object>(reader.GetString(9)) : null,
                elliottTrend = reader.IsDBNull(10) ? null : reader.GetString(10),
                entryZones = !reader.IsDBNull(11) ? JsonSerializer.Deserialize<object>(reader.GetString(11)) : null,
                riskLevel = reader.IsDBNull(12) ? "medium" : reader.GetString(12),
                summary = !reader.IsDBNull(13) ? JsonSerializer.Deserialize<object>(reader.GetString(13)) : null,
                aiCommentary = !reader.IsDBNull(14) ? reader.GetString(14) : null,
                hasAccess = true,
                isBlurred = false,
                requiredPlan,
                createdAt = reader.GetDateTime(16),
                disclaimer = "Educational analysis only — NOT investment advice.",
            });
        }
    }
}
