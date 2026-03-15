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
[Route("api/paytr")]
public sealed class PayTrController : ControllerBase
{
    private readonly PayTrService _paytr;
    private readonly ILogger<PayTrController> _logger;
    private readonly string _connectionString;

    public PayTrController(
        PayTrService paytr,
        ILogger<PayTrController> logger,
        IConfiguration config)
    {
        _paytr = paytr;
        _logger = logger;
        _connectionString = config.GetConnectionString("Postgres")
            ?? config["POSTGRES_CONNECTION_STRING"]
            ?? throw new InvalidOperationException("Postgres connection string not configured.");
    }

    /// <summary>
    /// Creates a PayTR payment token and returns the checkout URL.
    /// </summary>
    [Authorize]
    [HttpPost("checkout")]
    public async Task<IActionResult> CreateCheckout(
        [FromBody] PayTrCheckoutRequest request,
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
            var url = await _paytr.CreatePaymentTokenAsync(userId, email, planCode!, userIp, ct);
            return Ok(new { url });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create PayTR checkout for user {UserId}", userId);
            return StatusCode(500, new { error = "Failed to create PayTR payment. Please try again." });
        }
    }

    /// <summary>
    /// PayTR callback endpoint. PayTR sends a form POST with payment result.
    /// Must respond with "OK" on success, otherwise PayTR retries.
    /// </summary>
    [HttpPost("callback")]
    [AllowAnonymous]
    [RequestSizeLimit(1_048_576)] // 1 MB
    public async Task<IActionResult> Callback(CancellationToken ct)
    {
        var merchantOid = Request.Form["merchant_oid"].ToString();
        var status = Request.Form["status"].ToString();
        var totalAmount = Request.Form["total_amount"].ToString();
        var hash = Request.Form["hash"].ToString();

        _logger.LogInformation("PayTR callback: oid={Oid}, status={Status}, amount={Amount}",
            merchantOid, status, totalAmount);

        if (string.IsNullOrEmpty(merchantOid) || string.IsNullOrEmpty(hash))
        {
            _logger.LogWarning("PayTR callback missing required fields");
            return BadRequest("Missing required fields.");
        }

        if (!_paytr.ValidateCallback(merchantOid, status, totalAmount, hash))
        {
            _logger.LogWarning("PayTR callback hash validation failed for oid {Oid}", merchantOid);
            return BadRequest("Invalid hash.");
        }

        // Idempotency check
        await using var idempConn = new NpgsqlConnection(_connectionString);
        await idempConn.OpenAsync(ct);

        if (!await Helpers.WebhookIdempotencyHelper.TryClaimAsync(idempConn, merchantOid, "paytr", status, ct))
        {
            _logger.LogInformation("PayTR callback {Oid} already processed", merchantOid);
            return Content("OK");
        }

        try
        {
            if (status == "success")
            {
                await _paytr.HandlePaymentSuccessAsync(merchantOid, ct);
            }
            else
            {
                _logger.LogWarning("PayTR payment failed for oid {Oid}: status={Status}", merchantOid, status);
            }

            await Helpers.WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, merchantOid, ct);
        }
        catch (Exception ex)
        {
            await Helpers.WebhookIdempotencyHelper.MarkFailedAsync(idempConn, merchantOid, ct);
            throw;
        }

        // PayTR expects "OK" response, otherwise it retries
        return Content("OK");
    }
}

public sealed record PayTrCheckoutRequest(string? PlanCode);
