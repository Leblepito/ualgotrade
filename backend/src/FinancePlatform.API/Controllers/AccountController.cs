using System;
using System.IdentityModel.Tokens.Jwt;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/account")]
public sealed class AccountController : ControllerBase
{
    private readonly IAuthRepository _repo;
    private readonly NpgsqlDataSource _ds;
    private readonly IPasswordHasher<AuthService.PasswordHasherUser> _hasher;

    public AccountController(IAuthRepository repo, NpgsqlDataSource ds, IPasswordHasher<AuthService.PasswordHasherUser> hasher)
    {
        _repo = repo;
        _ds = ds;
        _hasher = hasher;
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        var sub = User.Claims.FirstOrDefault(c => c.Type == JwtRegisteredClaimNames.Sub)?.Value;
        var email = User.Claims.FirstOrDefault(c => c.Type == JwtRegisteredClaimNames.Email)?.Value;
        var displayName = User.Claims.FirstOrDefault(c => c.Type == "display_name")?.Value;
        var roles = User.Claims.Where(c => c.Type == System.Security.Claims.ClaimTypes.Role).Select(c => c.Value).ToArray();

        var (planCode, maxIndicators, maxBacktestsPerDay) = await _repo.GetEntitlementAsync(userId, ct);

        // Fetch subscription end date (if paid user)
        string? subscriptionEnd = null;
        if (planCode != "free")
        {
            try
            {
                subscriptionEnd = await _repo.GetSubscriptionEndAsync(userId, ct);
            }
            catch { /* non-fatal */ }
        }

        return Ok(new
        {
            userId = sub ?? userId.ToString(),
            email,
            displayName = string.IsNullOrWhiteSpace(displayName) ? null : displayName,
            roles,
            planCode,
            maxIndicators,
            maxBacktestsPerDay,
            subscriptionEnd
        });
    }

    [Authorize]
    [HttpPatch("language")]
    public async Task<IActionResult> UpdateLanguage([FromBody] UpdateLanguageRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.Language))
            return BadRequest(new { error = "Language is required." });

        var validLangs = new[] { "en", "tr", "th", "ar", "ru", "zh" };
        if (!validLangs.Contains(request.Language.ToLowerInvariant()))
            return BadRequest(new { error = "Invalid language code. Supported: en, tr, th, ar, ru, zh." });

        var userId = AuthService.GetUserId(User);
        await _repo.UpdatePreferredLanguageAsync(userId, request.Language.ToLowerInvariant(), ct);

        return Ok(new { ok = true, language = request.Language.ToLowerInvariant() });
    }

    [Authorize]
    [HttpPatch("display-name")]
    public async Task<IActionResult> UpdateDisplayName([FromBody] UpdateDisplayNameRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.DisplayName))
            return BadRequest(new { error = "Display name is required." });

        var trimmed = request.DisplayName.Trim();
        if (trimmed.Length < 2 || trimmed.Length > 64)
            return BadRequest(new { error = "Display name must be 2-64 characters." });

        var userId = AuthService.GetUserId(User);
        await _repo.UpdateDisplayNameAsync(userId, trimmed, ct);

        return Ok(new { ok = true, displayName = trimmed });
    }

    /// <summary>Get notification preferences for the current user.</summary>
    [Authorize]
    [HttpGet("notification-prefs")]
    public async Task<IActionResult> GetNotificationPrefs(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        await using var cmd = _ds.CreateCommand(@"
            SELECT email_signals, email_weekly, telegram_signals, telegram_chat_id, push_browser
            FROM user_notification_pref
            WHERE user_id = $1");
        cmd.Parameters.AddWithValue(userId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);

        if (!await reader.ReadAsync(ct))
            return Ok(new { emailSignals = true, emailWeekly = true, telegramSignals = false, telegramChatId = (string?)null, pushBrowser = false });

        return Ok(new
        {
            emailSignals = reader.GetBoolean(0),
            emailWeekly = reader.GetBoolean(1),
            telegramSignals = reader.GetBoolean(2),
            telegramChatId = reader.IsDBNull(3) ? null : reader.GetString(3),
            pushBrowser = reader.GetBoolean(4),
        });
    }

    /// <summary>Update notification preferences for the current user.</summary>
    [Authorize]
    [HttpPatch("notification-prefs")]
    public async Task<IActionResult> UpdateNotificationPrefs([FromBody] UpdateNotificationPrefsRequest request, CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        await using var cmd = _ds.CreateCommand(@"
            INSERT INTO user_notification_pref (user_id, email_signals, email_weekly, telegram_signals, telegram_chat_id, push_browser, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                email_signals   = EXCLUDED.email_signals,
                email_weekly    = EXCLUDED.email_weekly,
                telegram_signals = EXCLUDED.telegram_signals,
                telegram_chat_id = EXCLUDED.telegram_chat_id,
                push_browser    = EXCLUDED.push_browser,
                updated_at      = NOW()");
        cmd.Parameters.AddWithValue(userId);
        cmd.Parameters.AddWithValue(request.EmailSignals ?? true);
        cmd.Parameters.AddWithValue(request.EmailWeekly ?? true);
        cmd.Parameters.AddWithValue(request.TelegramSignals ?? false);
        cmd.Parameters.AddWithValue((object?)request.TelegramChatId ?? DBNull.Value);
        cmd.Parameters.AddWithValue(request.PushBrowser ?? false);
        await cmd.ExecuteNonQueryAsync(ct);

        return Ok(new { ok = true });
    }

    /// <summary>Change the authenticated user's password.</summary>
    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.CurrentPassword) || string.IsNullOrWhiteSpace(request?.NewPassword))
            return BadRequest(new { error = "currentPassword and newPassword are required." });

        if (request.NewPassword.Length < 8)
            return BadRequest(new { error = "New password must be at least 8 characters." });

        var userId = AuthService.GetUserId(User);
        var user = await _repo.FindUserByIdAsync(userId, ct);
        if (user is null) return NotFound(new { error = "User not found." });

        var verifyResult = _hasher.VerifyHashedPassword(new AuthService.PasswordHasherUser(userId), user.PasswordHash, request.CurrentPassword);
        if (verifyResult == PasswordVerificationResult.Failed)
            return BadRequest(new { error = "Current password is incorrect." });

        var newHash = _hasher.HashPassword(new AuthService.PasswordHasherUser(userId), request.NewPassword);
        await _repo.UpdatePasswordHashAsync(userId, newHash, ct);

        // Revoke all other sessions (force re-login everywhere)
        await _repo.RevokeAllSessionsForUserAsync(userId, ct);

        return Ok(new { ok = true, message = "Password changed successfully. All other sessions have been signed out." });
    }

    /// <summary>List active sessions for the current user.</summary>
    [Authorize]
    [HttpGet("sessions")]
    public async Task<IActionResult> GetSessions(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        await using var cmd = _ds.CreateCommand(@"
            SELECT id, user_agent, ip, created_at, last_used_at, expires_at
            FROM user_session
            WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
            ORDER BY last_used_at DESC
            LIMIT 20");
        cmd.Parameters.AddWithValue(userId);

        var sessions = new System.Collections.Generic.List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            sessions.Add(new
            {
                id = reader.GetGuid(0).ToString(),
                userAgent = reader.IsDBNull(1) ? null : reader.GetString(1),
                ip = reader.IsDBNull(2) ? null : reader.GetValue(2)?.ToString(),
                createdAt = reader.GetDateTime(3),
                lastUsedAt = reader.IsDBNull(4) ? (DateTime?)null : reader.GetDateTime(4),
                expiresAt = reader.GetDateTime(5),
            });
        }
        return Ok(sessions);
    }

    /// <summary>Revoke a specific session.</summary>
    [Authorize]
    [HttpDelete("sessions/{sessionId}")]
    public async Task<IActionResult> RevokeSession(Guid sessionId, CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        // Ensure the session belongs to this user
        await using var cmd = _ds.CreateCommand("UPDATE user_session SET revoked_at = NOW() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL");
        cmd.Parameters.AddWithValue(sessionId);
        cmd.Parameters.AddWithValue(userId);
        var rows = await cmd.ExecuteNonQueryAsync(ct);
        if (rows == 0) return NotFound(new { error = "Session not found." });
        return Ok(new { ok = true });
    }
}

public sealed record UpdateLanguageRequest(string? Language);
public sealed record UpdateDisplayNameRequest(string? DisplayName);
public sealed record UpdateNotificationPrefsRequest(
    bool? EmailSignals,
    bool? EmailWeekly,
    bool? TelegramSignals,
    string? TelegramChatId,
    bool? PushBrowser);
public sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);
