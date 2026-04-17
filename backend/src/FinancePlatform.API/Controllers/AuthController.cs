using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Middleware;
using FinancePlatform.API.Services;
using FinancePlatform.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/auth")]
[EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _auth;
    private readonly AuthOptions _options;
    private readonly JwtTokenService _jwt;
    private readonly IAuthRepository _repo;
    private readonly ITwoFactorService _twoFactor;
    private readonly IEncryptionService _encryption;
    private readonly IEmailService _emailService;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        IAuthService auth,
        IOptions<AuthOptions> options,
        JwtTokenService jwt,
        IAuthRepository repo,
        ITwoFactorService twoFactor,
        IEncryptionService encryption,
        IEmailService emailService,
        ILogger<AuthController> logger)
    {
        _auth = auth;
        _options = options.Value;
        _jwt = jwt;
        _repo = repo;
        _twoFactor = twoFactor;
        _encryption = encryption;
        _emailService = emailService;
        _logger = logger;
    }

    [HttpPost("signup")]
    [ProducesResponseType(200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(409)]
    [ProducesResponseType(429)]
    public virtual async Task<IActionResult> SignUp([FromBody] SignUpRequest request, CancellationToken ct)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.Email))
            return BadRequest(new { error = "Email is required." });

        try
        {
            var result = await _auth.SignUpAsync(
                request,
                userAgent: Request.Headers.UserAgent.FirstOrDefault(),
                ip: HttpContext.Connection.RemoteIpAddress,
                response: Response,
                ct: ct);

            AuthService.SetAccessTokenCookie(Response, result.AccessToken, TimeSpan.FromMinutes(15));
            var csrfToken = CsrfMiddleware.GenerateCsrfToken();
            CsrfMiddleware.SetCsrfCookie(Response, csrfToken);

            // Send welcome email (non-blocking — failure must not break signup)
            try { await _emailService.SendWelcomeAsync(result.Email, result.DisplayName ?? "", ct); }
            catch (Exception ex) { _logger.LogWarning(ex, "Welcome email failed for {Email}", result.Email); }

            return Ok(new
            {
                userId = result.UserId,
                email = result.Email,
                displayName = result.DisplayName,
                roles = result.Roles,
            });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [HttpPost("signin")]
    [ProducesResponseType(200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(429)]
    public virtual async Task<IActionResult> SignIn([FromBody] SignInRequest request, CancellationToken ct)
    {
        try
        {
            var result = await _auth.SignInAsync(
                request,
                userAgent: Request.Headers.UserAgent.FirstOrDefault(),
                ip: HttpContext.Connection.RemoteIpAddress,
                response: Response,
                ct: ct);

            // Check if 2FA is enabled for this user
            bool twoFactorEnabled = false;
            try
            {
                var (tfEnabled, _) = await _repo.GetTwoFactorStatusAsync(result.UserId, ct);
                twoFactorEnabled = tfEnabled;
            }
            catch
            {
                // Migration not applied yet — skip 2FA check
            }
            if (twoFactorEnabled)
            {
                var tempToken = _jwt.GenerateTempToken(result.UserId);
                return Ok(new { requires2FA = true, tempToken });
            }

            AuthService.SetAccessTokenCookie(Response, result.AccessToken, TimeSpan.FromMinutes(15));
            var csrfToken = CsrfMiddleware.GenerateCsrfToken();
            CsrfMiddleware.SetCsrfCookie(Response, csrfToken);

            return Ok(new
            {
                userId = result.UserId,
                email = result.Email,
                displayName = result.DisplayName,
                roles = result.Roles,
            });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request, CancellationToken ct)
    {
        try
        {
            var refreshToken = ResolveRefreshToken(request.RefreshToken);
            var result = await _auth.RefreshAsync(
                refreshToken,
                userAgent: Request.Headers.UserAgent.FirstOrDefault(),
                ip: HttpContext.Connection.RemoteIpAddress,
                response: Response,
                ct: ct);

            AuthService.SetAccessTokenCookie(Response, result.AccessToken, TimeSpan.FromMinutes(15));
            var csrfToken = CsrfMiddleware.GenerateCsrfToken();
            CsrfMiddleware.SetCsrfCookie(Response, csrfToken);

            return Ok(new
            {
                userId = result.UserId,
                email = result.Email,
                displayName = result.DisplayName,
                roles = result.Roles,
            });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [HttpPost("signout")]
    public async Task<IActionResult> SignOut([FromBody] SignOutRequest request, CancellationToken ct)
    {
        try
        {
            var refreshToken = ResolveRefreshToken(request.RefreshToken);
            await _auth.SignOutAsync(refreshToken, Response, ct);
            AuthService.ClearAccessTokenCookie(Response);
            return Ok(new { ok = true });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [Authorize]
    [HttpPost("signout-all")]
    public async Task<IActionResult> SignOutAll(CancellationToken ct)
    {
        try
        {
            var userId = AuthService.GetUserId(User);
            await _auth.SignOutAllAsync(userId, Response, ct);
            AuthService.ClearAccessTokenCookie(Response);
            return Ok(new { ok = true });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [HttpPost("verify-email")]
    [DisableRateLimiting]
    public async Task<IActionResult> VerifyEmail([FromBody] VerifyEmailRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.Token))
            return BadRequest(new { error = "Token is required." });

        try
        {
            var verified = await _auth.VerifyEmailAsync(request.Token, ct);
            return verified
                ? Ok(new { ok = true, message = "Email verified successfully." })
                : BadRequest(new { error = "Invalid or expired verification token." });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [HttpPost("resend-verification")]
    public async Task<IActionResult> ResendVerification([FromBody] ResendVerificationRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.Email))
            return BadRequest(new { error = "Email is required." });

        try
        {
            await _auth.ResendVerificationEmailAsync(request.Email, ct);
            return Ok(new { ok = true, message = "If the email exists and is not verified, a verification email has been sent." });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [HttpPost("forgot-password")]
    [EnableRateLimiting("password-reset")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.Email))
            return BadRequest(new { error = "Email is required." });

        try
        {
            await _auth.RequestPasswordResetAsync(request.Email, ct);
            return Ok(new { ok = true, message = "If the email exists, a password reset link has been sent." });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    [HttpPost("reset-password")]
    [EnableRateLimiting("password-reset")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.Token) || string.IsNullOrWhiteSpace(request?.NewPassword))
            return BadRequest(new { error = "Token and new password are required." });

        try
        {
            await _auth.ResetPasswordAsync(request.Token, request.NewPassword, ct);
            return Ok(new { ok = true, message = "Password has been reset successfully." });
        }
        catch (AuthException ex)
        {
            return StatusCode(ex.StatusCode, new { error = ex.Message });
        }
    }

    // In-memory 2FA attempt tracker — prevents brute force on TOTP codes
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, (int count, DateTime firstAttempt)> _2faAttempts = new();
    private const int Max2FAAttempts = 5;
    private static readonly TimeSpan _2faLockoutWindow = TimeSpan.FromMinutes(15);

    [HttpPost("2fa/validate")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Validate2FA([FromBody] Validate2FARequest request, CancellationToken ct)
    {
        var userId = _jwt.ValidateTempToken(request.TempToken);
        if (userId == null) return Unauthorized(new { error = "Invalid or expired token" });

        // 2FA brute force protection
        var attemptKey = $"2fa:{userId.Value}";
        if (_2faAttempts.TryGetValue(attemptKey, out var attempt))
        {
            if (attempt.count >= Max2FAAttempts && DateTime.UtcNow - attempt.firstAttempt < _2faLockoutWindow)
            {
                _logger.LogWarning("2FA brute force blocked for user {UserId} — {Count} attempts", userId.Value, attempt.count);
                return StatusCode(429, new { error = "Too many 2FA attempts. Try again in 15 minutes." });
            }
            if (DateTime.UtcNow - attempt.firstAttempt >= _2faLockoutWindow)
                _2faAttempts.TryRemove(attemptKey, out _); // Reset expired window
        }

        var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId.Value, ct);
        if (!enabled || encryptedSecret == null)
            return BadRequest(new { error = "2FA not enabled" });

        var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret));
        if (!_twoFactor.ValidateTotp(secret, request.Code))
        {
            _2faAttempts.AddOrUpdate(attemptKey,
                _ => (1, DateTime.UtcNow),
                (_, existing) => (existing.count + 1, existing.firstAttempt));
            return Unauthorized(new { error = "Invalid 2FA code" });
        }

        // Success — clear attempts
        _2faAttempts.TryRemove(attemptKey, out _);
        var authResult = await _auth.CompleteSignInAsync(userId.Value, HttpContext, ct);
        AuthService.SetAccessTokenCookie(Response, authResult.AccessToken, TimeSpan.FromMinutes(15));
        var csrfToken = CsrfMiddleware.GenerateCsrfToken();
        CsrfMiddleware.SetCsrfCookie(Response, csrfToken);
        return Ok(new { userId = authResult.UserId, email = authResult.Email, displayName = authResult.DisplayName, roles = authResult.Roles });
    }

    [HttpPost("2fa/backup-validate")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ValidateBackup2FA([FromBody] ValidateBackupRequest request, CancellationToken ct)
    {
        var userId = _jwt.ValidateTempToken(request.TempToken);
        if (userId == null) return Unauthorized(new { error = "Invalid or expired token" });

        var (enabled, _) = await _repo.GetTwoFactorStatusAsync(userId.Value, ct);
        if (!enabled)
            return BadRequest(new { error = "2FA not enabled" });

        var backupCodes = await _repo.GetUnusedBackupCodesAsync(userId.Value, ct);
        var match = backupCodes.FirstOrDefault(bc => _twoFactor.VerifyBackupCode(request.Code, bc.hash));
        if (match == default)
            return Unauthorized(new { error = "Invalid backup code" });

        await _repo.MarkBackupCodeUsedAsync(match.id, ct);

        var authResult = await _auth.CompleteSignInAsync(userId.Value, HttpContext, ct);
        AuthService.SetAccessTokenCookie(Response, authResult.AccessToken, TimeSpan.FromMinutes(15));
        var csrfToken = CsrfMiddleware.GenerateCsrfToken();
        CsrfMiddleware.SetCsrfCookie(Response, csrfToken);
        return Ok(new { userId = authResult.UserId, email = authResult.Email, displayName = authResult.DisplayName, roles = authResult.Roles });
    }

    private string ResolveRefreshToken(string? provided)
    {
        if (!string.IsNullOrWhiteSpace(provided)) return provided.Trim();

        if (_options.UseRefreshCookie && Request.Cookies.TryGetValue(_options.RefreshCookieName, out var cookieToken))
        {
            return cookieToken;
        }

        return string.Empty;
    }
}

public record Validate2FARequest(string TempToken, string Code);
public record ValidateBackupRequest(string TempToken, string Code);

