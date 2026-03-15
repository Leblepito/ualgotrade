using System;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Helpers;
using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/iyzico")]
public sealed class IyzicoController : ControllerBase
{
    private readonly IyzicoService _iyzico;
    private readonly ILogger<IyzicoController> _logger;
    private readonly string _connectionString;

    public IyzicoController(
        IyzicoService iyzico,
        ILogger<IyzicoController> logger,
        IConfiguration config)
    {
        _iyzico = iyzico;
        _logger = logger;
        _connectionString = config.GetConnectionString("Postgres")
            ?? config["POSTGRES_CONNECTION_STRING"]
            ?? throw new InvalidOperationException("Postgres connection string not configured.");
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
        var (planCode, validationError) = PlanValidationHelper.ValidatePlanCode(request?.PlanCode);
        if (validationError is not null)
            return validationError;

        var userId = AuthService.GetUserId(User);
        var email = User.Claims.FirstOrDefault(c => c.Type == System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email)?.Value ?? "";
        var userIp = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";

        try
        {
            var url = await _iyzico.CreateCheckoutAsync(userId, email, planCode!, userIp, ct);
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
    [RequestSizeLimit(1_048_576)] // 1 MB
    public async Task<IActionResult> Callback(CancellationToken ct)
    {
        var token = Request.Form["token"].ToString();

        if (string.IsNullOrEmpty(token))
        {
            _logger.LogWarning("iyzico callback received without token");
            return BadRequest(new { error = "Missing token." });
        }

        // Idempotency check
        await using var idempConn = new NpgsqlConnection(_connectionString);
        await idempConn.OpenAsync(ct);

        if (!await Helpers.WebhookIdempotencyHelper.TryClaimAsync(idempConn, token, "iyzico", "callback", ct))
        {
            _logger.LogInformation("iyzico callback already processed for token");
            return Redirect("/pricing?status=duplicate");
        }

        try
        {
            var (success, redirectUrl) = await _iyzico.HandleCallbackAsync(token, ct);
            await Helpers.WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, token, ct);

            _logger.LogInformation("iyzico callback processed: success={Success}, redirecting to {Url}",
                success, redirectUrl);

            return Redirect(redirectUrl);
        }
        catch (Exception ex)
        {
            await Helpers.WebhookIdempotencyHelper.MarkFailedAsync(idempConn, token, ct);
            _logger.LogError(ex, "Error processing iyzico callback");
            return Redirect("/pricing?iyzico_error=1");
        }
    }
}

public sealed record IyzicoCheckoutRequest(string? PlanCode);
