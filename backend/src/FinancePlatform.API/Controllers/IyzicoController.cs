using System;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/iyzico")]
public sealed class IyzicoController : ControllerBase
{
    private readonly IyzicoService _iyzico;
    private readonly ILogger<IyzicoController> _logger;

    public IyzicoController(
        IyzicoService iyzico,
        ILogger<IyzicoController> logger)
    {
        _iyzico = iyzico;
        _logger = logger;
    }

    /// <summary>
    /// Creates an iyzico Checkout Form session and returns the payment page URL.
    /// </summary>
    [Authorize]
    [HttpPost("checkout")]
    public async Task<IActionResult> CreateCheckout(
        [FromBody] IyzicoCheckoutRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.PlanCode))
            return BadRequest(new { error = "planCode is required (pro or premium)." });

        var planCode = request.PlanCode.ToLowerInvariant();
        if (planCode is not "pro" and not "premium")
            return BadRequest(new { error = "planCode must be 'pro' or 'premium'." });

        var userId = AuthService.GetUserId(User);
        var email = User.Claims.FirstOrDefault(c => c.Type == System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email)?.Value ?? "";
        var userIp = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";

        try
        {
            var url = await _iyzico.CreateCheckoutAsync(userId, email, planCode, userIp, ct);
            return Ok(new { url });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create iyzico checkout for user {UserId}", userId);
            return StatusCode(500, new { error = "Failed to create iyzico payment. Please try again." });
        }
    }

    /// <summary>
    /// iyzico callback endpoint. Called by iyzico after payment completion.
    /// iyzico sends a form POST with a "token" field.
    /// Must redirect the user to success or failure page.
    /// </summary>
    [HttpPost("callback")]
    [AllowAnonymous]
    public async Task<IActionResult> Callback(CancellationToken ct)
    {
        var token = Request.Form["token"].ToString();

        if (string.IsNullOrEmpty(token))
        {
            _logger.LogWarning("iyzico callback received without token");
            return BadRequest(new { error = "Missing token." });
        }

        try
        {
            var (success, redirectUrl) = await _iyzico.HandleCallbackAsync(token, ct);

            _logger.LogInformation("iyzico callback processed: success={Success}, redirecting to {Url}",
                success, redirectUrl);

            return Redirect(redirectUrl);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing iyzico callback");
            return Redirect(_iyzico is not null ? "/pricing?iyzico_error=1" : "/pricing");
        }
    }
}

public sealed record IyzicoCheckoutRequest(string? PlanCode);
