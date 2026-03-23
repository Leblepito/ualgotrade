using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;
using NpgsqlTypes;
using FinancePlatform.API.Auth;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/referral")]
[Authorize]
public class ReferralController : ControllerBase
{
    private readonly NpgsqlDataSource _db;
    private readonly ILogger<ReferralController> _logger;

    public ReferralController(NpgsqlDataSource db, ILogger<ReferralController> logger)
    {
        _db = db;
        _logger = logger;
    }

    private static string GenerateCode()
    {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        Span<byte> bytes = stackalloc byte[8];
        RandomNumberGenerator.Fill(bytes);
        return string.Create(8, bytes.ToArray(), static (span, b) =>
        {
            const string c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
            for (var i = 0; i < span.Length; i++)
                span[i] = c[b[i] % c.Length];
        });
    }

    /// <summary>Generate or retrieve the user's referral code.</summary>
    [HttpPost("generate")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Generate(CancellationToken ct)
    {
        var userGuid = AuthService.GetUserId(User);
        var userId = userGuid.ToString();

        await using var conn = await _db.OpenConnectionAsync(ct);

        // Check if user already has a code
        await using var checkCmd = conn.CreateCommand();
        checkCmd.CommandText = "SELECT code FROM referral_codes WHERE user_id = @uid::uuid";
        checkCmd.Parameters.AddWithValue("uid", userId);
        var existing = await checkCmd.ExecuteScalarAsync(ct);
        if (existing is string existingCode)
            return Ok(new { code = existingCode });

        // Generate unique code
        for (var attempt = 0; attempt < 5; attempt++)
        {
            var code = GenerateCode();
            try
            {
                await using var insertCmd = conn.CreateCommand();
                insertCmd.CommandText = "INSERT INTO referral_codes (user_id, code) VALUES (@uid::uuid, @code) RETURNING code";
                insertCmd.Parameters.AddWithValue("uid", userId);
                insertCmd.Parameters.AddWithValue("code", code);
                var result = await insertCmd.ExecuteScalarAsync(ct);
                return Ok(new { code = result?.ToString() });
            }
            catch (PostgresException ex) when (ex.SqlState == "23505")
            {
                // Unique violation — retry with different code
                continue;
            }
        }

        return StatusCode(500, new { error = "Failed to generate unique code" });
    }

    /// <summary>Claim a referral code (called during registration).</summary>
    [HttpPost("claim")]
    public async Task<IActionResult> Claim([FromBody] ClaimRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.Code))
            return BadRequest(new { error = "Code is required" });

        var referredGuid = AuthService.GetUserId(User);
        var referredId = referredGuid.ToString();

        await using var conn = await _db.OpenConnectionAsync(ct);

        // Find the referral code
        await using var findCmd = conn.CreateCommand();
        findCmd.CommandText = "SELECT user_id, bonus_u2coin FROM referral_codes WHERE code = @code";
        findCmd.Parameters.AddWithValue("code", request.Code.Trim().ToUpperInvariant());
        await using var reader = await findCmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
            return NotFound(new { error = "Invalid referral code" });

        var referrerGuid = reader.GetGuid(0);
        var referrerId = referrerGuid.ToString();
        var bonusAmount = reader.GetInt32(1);
        await reader.CloseAsync();

        // Can't refer yourself
        if (referrerId == referredId)
            return BadRequest(new { error = "Cannot use your own referral code" });

        // Insert claim (unique on referred_id)
        try
        {
            await using var claimCmd = conn.CreateCommand();
            claimCmd.CommandText = @"
                INSERT INTO referral_claims (referrer_id, referred_id, code, referrer_bonus, referred_bonus)
                VALUES (@referrer::uuid, @referred::uuid, @code, @rbonus, @dbonus)";
            claimCmd.Parameters.AddWithValue("referrer", referrerId);
            claimCmd.Parameters.AddWithValue("referred", referredId);
            claimCmd.Parameters.AddWithValue("code", request.Code.Trim().ToUpperInvariant());
            claimCmd.Parameters.AddWithValue("rbonus", bonusAmount);
            claimCmd.Parameters.AddWithValue("dbonus", 200);
            await claimCmd.ExecuteNonQueryAsync(ct);
        }
        catch (PostgresException ex) when (ex.SqlState == "23505")
        {
            return Conflict(new { error = "Referral already claimed" });
        }

        // Credit u2coin (sanal para) — best effort
        try
        {
            await using var creditReferrer = conn.CreateCommand();
            creditReferrer.CommandText = @"
                UPDATE u2coin_balances SET balance = balance + @amount
                WHERE user_id = @uid::uuid";
            creditReferrer.Parameters.AddWithValue("amount", bonusAmount);
            creditReferrer.Parameters.AddWithValue("uid", referrerId);
            await creditReferrer.ExecuteNonQueryAsync(ct);

            await using var creditReferred = conn.CreateCommand();
            creditReferred.CommandText = @"
                UPDATE u2coin_balances SET balance = balance + @amount
                WHERE user_id = @uid::uuid";
            creditReferred.Parameters.AddWithValue("amount", 200);
            creditReferred.Parameters.AddWithValue("uid", referredId);
            await creditReferred.ExecuteNonQueryAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to credit referral u2coin bonus");
        }

        return Ok(new { referrer_bonus = bonusAmount, referred_bonus = 200 });
    }

    /// <summary>Get referral stats for current user.</summary>
    [HttpGet("stats")]
    public async Task<IActionResult> Stats(CancellationToken ct)
    {
        var userGuid = AuthService.GetUserId(User);
        var userId = userGuid.ToString();

        await using var conn = await _db.OpenConnectionAsync(ct);

        // Get code
        await using var codeCmd = conn.CreateCommand();
        codeCmd.CommandText = "SELECT code FROM referral_codes WHERE user_id = @uid::uuid";
        codeCmd.Parameters.AddWithValue("uid", userId);
        var code = await codeCmd.ExecuteScalarAsync(ct) as string;

        // Get claim count + total bonus
        await using var statsCmd = conn.CreateCommand();
        statsCmd.CommandText = @"
            SELECT COUNT(*), COALESCE(SUM(referrer_bonus), 0)
            FROM referral_claims WHERE referrer_id = @uid::uuid";
        statsCmd.Parameters.AddWithValue("uid", userId);
        await using var reader = await statsCmd.ExecuteReaderAsync(ct);
        long count = 0;
        long totalBonus = 0;
        if (await reader.ReadAsync(ct))
        {
            count = reader.GetInt64(0);
            totalBonus = reader.GetInt64(1);
        }

        return Ok(new
        {
            code,
            referral_count = count,
            total_bonus_earned = totalBonus,
        });
    }

    public sealed record ClaimRequest(string Code);
}
