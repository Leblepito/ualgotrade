using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Middleware;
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

    public AuthController(IAuthService auth, IOptions<AuthOptions> options)
    {
        _auth = auth;
        _options = options.Value;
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

