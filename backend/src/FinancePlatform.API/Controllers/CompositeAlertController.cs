using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Auth;
using Npgsql;
using System.Text.Json;

namespace FinancePlatform.API.Controllers
{
    /// <summary>
    /// Cross-indicator composite alerts — fires when multiple indicators agree.
    /// </summary>
    [ApiController]
    [Route("api/composite-alerts")]
    [Authorize]
    public class CompositeAlertController : ControllerBase
    {
        private readonly NpgsqlDataSource _db;

        public CompositeAlertController(NpgsqlDataSource db)
        {
            _db = db;
        }

        /// <summary>Get all composite alert rules for the current user.</summary>
        [HttpGet]
        public async Task<IActionResult> GetRules(CancellationToken ct)
        {
            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT id, name, symbol, timeframe, is_active, logic_operator,
                       conditions_json, min_confidence, frequency, expiration_time,
                       notification_channels, status, trigger_count, last_triggered_at, created_at
                FROM composite_alert_rule
                WHERE user_id = $1
                ORDER BY created_at DESC";
            cmd.Parameters.AddWithValue(userId);

            var rules = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                rules.Add(new
                {
                    id = reader.GetGuid(0),
                    name = reader.GetString(1),
                    symbol = reader.GetString(2),
                    timeframe = reader.GetString(3),
                    isActive = reader.GetBoolean(4),
                    logicOperator = reader.GetString(5),
                    conditions = JsonSerializer.Deserialize<List<object>>(reader.GetString(6)),
                    minConfidence = reader.GetDecimal(7),
                    frequency = reader.GetString(8),
                    expirationTime = reader.IsDBNull(9) ? (DateTime?)null : reader.GetDateTime(9),
                    notificationChannels = JsonSerializer.Deserialize<List<string>>(reader.GetString(10)),
                    status = reader.GetString(11),
                    triggerCount = reader.GetInt32(12),
                    lastTriggeredAt = reader.IsDBNull(13) ? (DateTime?)null : reader.GetDateTime(13),
                    createdAt = reader.GetDateTime(14),
                });
            }

            return Ok(rules);
        }

        /// <summary>Create a new composite alert rule.</summary>
        [HttpPost]
        public async Task<IActionResult> CreateRule([FromBody] CreateCompositeAlertRequest request, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request?.Name) || string.IsNullOrWhiteSpace(request.Symbol))
                return BadRequest(new { error = "Name and symbol are required." });

            if (request.Conditions == null || request.Conditions.Count < 2)
                return BadRequest(new { error = "At least 2 indicator conditions are required for a composite alert." });

            var validLogicOps = new[] { "AND", "OR" };
            if (!Array.Exists(validLogicOps, x => x == (request.LogicOperator ?? "AND")))
                return BadRequest(new { error = "LogicOperator must be AND or OR." });

            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                INSERT INTO composite_alert_rule
                    (user_id, name, symbol, timeframe, logic_operator, conditions_json,
                     min_confidence, frequency, expiration_time, notification_channels)
                VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10::jsonb)
                RETURNING id";
            cmd.Parameters.AddWithValue(userId);
            cmd.Parameters.AddWithValue(request.Name);
            cmd.Parameters.AddWithValue(request.Symbol);
            cmd.Parameters.AddWithValue(request.Timeframe ?? "1h");
            cmd.Parameters.AddWithValue(request.LogicOperator ?? "AND");
            cmd.Parameters.AddWithValue(JsonSerializer.Serialize(request.Conditions));
            cmd.Parameters.AddWithValue(request.MinConfidence ?? 0.7m);
            cmd.Parameters.AddWithValue(request.Frequency ?? "OnlyOnce");
            cmd.Parameters.AddWithValue(request.ExpirationTime.HasValue ? (object)request.ExpirationTime.Value : DBNull.Value);
            cmd.Parameters.AddWithValue(JsonSerializer.Serialize(request.NotificationChannels ?? new List<string> { "app" }));

            var result = await cmd.ExecuteScalarAsync(ct);
            if (result is not Guid id)
                return StatusCode(500, new { error = "Failed to create composite alert." });
            return Ok(new { id, created = true });
        }

        /// <summary>Update a composite alert rule.</summary>
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRule(Guid id, [FromBody] UpdateCompositeAlertRequest request, CancellationToken ct)
        {
            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                UPDATE composite_alert_rule SET
                    name = COALESCE($3, name),
                    is_active = COALESCE($4, is_active),
                    conditions_json = COALESCE($5::jsonb, conditions_json),
                    min_confidence = COALESCE($6, min_confidence),
                    frequency = COALESCE($7, frequency)
                WHERE id = $1 AND user_id = $2
                RETURNING id";
            cmd.Parameters.AddWithValue(id);
            cmd.Parameters.AddWithValue(userId);
            cmd.Parameters.AddWithValue((object?)request.Name ?? DBNull.Value);
            cmd.Parameters.AddWithValue(request.IsActive.HasValue ? (object)request.IsActive.Value : DBNull.Value);
            cmd.Parameters.AddWithValue(request.Conditions != null ? (object)JsonSerializer.Serialize(request.Conditions) : DBNull.Value);
            cmd.Parameters.AddWithValue(request.MinConfidence.HasValue ? (object)request.MinConfidence.Value : DBNull.Value);
            cmd.Parameters.AddWithValue((object?)request.Frequency ?? DBNull.Value);

            var result = await cmd.ExecuteScalarAsync(ct);
            if (result == null)
                return NotFound(new { error = "Rule not found." });

            return Ok(new { id, updated = true });
        }

        /// <summary>Delete a composite alert rule.</summary>
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteRule(Guid id, CancellationToken ct)
        {
            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "DELETE FROM composite_alert_rule WHERE id = $1 AND user_id = $2";
            cmd.Parameters.AddWithValue(id);
            cmd.Parameters.AddWithValue(userId);

            var rows = await cmd.ExecuteNonQueryAsync(ct);
            return rows > 0 ? Ok(new { deleted = true }) : NotFound(new { error = "Rule not found." });
        }

        /// <summary>Get trigger history for a composite alert rule.</summary>
        [HttpGet("{id}/triggers")]
        public async Task<IActionResult> GetTriggers(Guid id, [FromQuery] int limit = 20, CancellationToken ct = default)
        {
            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);

            // Verify ownership
            await using var ownerCmd = conn.CreateCommand();
            ownerCmd.CommandText = "SELECT id FROM composite_alert_rule WHERE id = $1 AND user_id = $2";
            ownerCmd.Parameters.AddWithValue(id);
            ownerCmd.Parameters.AddWithValue(userId);
            if (await ownerCmd.ExecuteScalarAsync(ct) == null)
                return NotFound(new { error = "Rule not found." });

            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT id, symbol, timeframe, triggered_signals, confidence_score,
                       price_at_trigger, market_context, created_at
                FROM composite_alert_trigger
                WHERE rule_id = $1
                ORDER BY created_at DESC LIMIT $2";
            cmd.Parameters.AddWithValue(id);
            cmd.Parameters.AddWithValue(limit);

            var triggers = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                triggers.Add(new
                {
                    id = reader.GetGuid(0),
                    symbol = reader.GetString(1),
                    timeframe = reader.GetString(2),
                    triggeredSignals = JsonSerializer.Deserialize<object>(reader.GetString(3)),
                    confidenceScore = reader.GetDecimal(4),
                    priceAtTrigger = reader.IsDBNull(5) ? (decimal?)null : reader.GetDecimal(5),
                    marketContext = reader.IsDBNull(6) ? null : JsonSerializer.Deserialize<object>(reader.GetString(6)),
                    createdAt = reader.GetDateTime(7),
                });
            }

            return Ok(triggers);
        }
    }

    public class CreateCompositeAlertRequest
    {
        public required string Name { get; set; }
        public required string Symbol { get; set; }
        public required string Timeframe { get; set; }
        public required string LogicOperator { get; set; }
        public required List<AlertConditionDto> Conditions { get; set; }
        public decimal? MinConfidence { get; set; }
        public required string Frequency { get; set; }
        public DateTime? ExpirationTime { get; set; }
        public required List<string> NotificationChannels { get; set; }
    }

    public class AlertConditionDto
    {
        public required string Indicator { get; set; }
        public required string Signal { get; set; }
        public double Weight { get; set; } = 1.0;
    }

    public class UpdateCompositeAlertRequest
    {
        public string? Name { get; set; }
        public bool? IsActive { get; set; }
        public List<AlertConditionDto>? Conditions { get; set; }
        public decimal? MinConfidence { get; set; }
        public string? Frequency { get; set; }
    }
}
