using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/wallet/buy")]
[Authorize]
public class CoinPurchaseController : ControllerBase
{
    private readonly WalletService _wallet;
    private readonly StripeService _stripe;
    private readonly NowPaymentsService _nowPayments;
    private readonly ILogger<CoinPurchaseController> _logger;

    public CoinPurchaseController(
        WalletService wallet,
        StripeService stripe,
        NowPaymentsService nowPayments,
        ILogger<CoinPurchaseController> logger)
    {
        _wallet = wallet;
        _stripe = stripe;
        _nowPayments = nowPayments;
        _logger = logger;
    }

    /// <summary>Buy u2Coin via Stripe (credit card).</summary>
    [HttpPost("stripe")]
    public async Task<IActionResult> BuyWithStripe([FromBody] BuyCoinRequest request, CancellationToken ct)
    {
        try
        {
            var (coinAmount, fiatCents) = _wallet.CalculatePrice(request.CoinAmount, request.PackageId);
            var userId = AuthService.GetUserId(User);
            var email = User.Claims.FirstOrDefault(c => c.Type == System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email)?.Value ?? "";

            var purchaseId = await _wallet.CreatePurchaseAsync(userId, coinAmount, fiatCents, "stripe", ct: ct);
            var session = await _stripe.CreateCoinCheckoutSessionAsync(userId, email, coinAmount, fiatCents, purchaseId, ct);
            await _wallet.UpdatePurchaseProviderIdAsync(purchaseId, session.Id, ct);

            return Ok(new { sessionId = session.Id, url = session.Url, coinAmount, fiatAmount = fiatCents / 100.0 });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create Stripe coin checkout");
            return StatusCode(500, new { error = "Failed to create payment. Please try again." });
        }
    }

    /// <summary>Buy u2Coin via USDT crypto.</summary>
    [HttpPost("crypto")]
    public async Task<IActionResult> BuyWithCrypto([FromBody] BuyCoinRequest request, CancellationToken ct)
    {
        try
        {
            var (coinAmount, fiatCents) = _wallet.CalculatePrice(request.CoinAmount, request.PackageId);
            var userId = AuthService.GetUserId(User);

            var purchaseId = await _wallet.CreatePurchaseAsync(userId, coinAmount, fiatCents, "crypto", ct: ct);
            var (invoiceUrl, invoiceId) = await _nowPayments.CreateCoinInvoiceAsync(userId, coinAmount, fiatCents / 100.0m, purchaseId, ct);
            await _wallet.UpdatePurchaseProviderIdAsync(purchaseId, invoiceId, ct);

            return Ok(new { invoiceUrl, invoiceId, coinAmount, fiatAmount = fiatCents / 100.0 });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create crypto coin checkout");
            return StatusCode(500, new { error = "Failed to create crypto payment. Please try again." });
        }
    }
}

public sealed record BuyCoinRequest(long CoinAmount = 0, string? PackageId = null);
