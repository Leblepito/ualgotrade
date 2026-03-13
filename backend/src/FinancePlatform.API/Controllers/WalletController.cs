using System.Linq;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/wallet")]
[Authorize]
public class WalletController : ControllerBase
{
    private readonly WalletService _wallet;
    private readonly StripeService _stripe;
    private readonly NowPaymentsService _nowPayments;
    private readonly ILogger<WalletController> _logger;

    public WalletController(
        WalletService wallet,
        StripeService stripe,
        NowPaymentsService nowPayments,
        ILogger<WalletController> logger)
    {
        _wallet = wallet;
        _stripe = stripe;
        _nowPayments = nowPayments;
        _logger = logger;
    }

    /// <summary>Get wallet balance and recent transactions.</summary>
    [HttpGet("balance")]
    public async Task<IActionResult> GetBalance(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        var wallet = await _wallet.GetOrCreateWalletAsync(userId, ct);
        var recent = await _wallet.GetTransactionsAsync(userId, 1, 10, ct);

        return Ok(new
        {
            balance = wallet.Balance,
            totalEarned = wallet.TotalEarned,
            totalSpent = wallet.TotalSpent,
            lastDailyBonus = wallet.LastDailyBonus,
            recentTransactions = recent.Select(t => new
            {
                type = t.Type,
                amount = t.Amount,
                balanceAfter = t.BalanceAfter,
                description = t.Description,
                createdAt = t.CreatedAt
            })
        });
    }

    /// <summary>Claim daily bonus (500 u2Coin, once per day).</summary>
    [HttpPost("daily-bonus")]
    public async Task<IActionResult> ClaimDailyBonus(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        await _wallet.GetOrCreateWalletAsync(userId, ct); // ensure wallet exists
        var result = await _wallet.ClaimDailyBonusAsync(userId, ct);

        if (!result.Success)
            return Conflict(new { message = result.Message, balance = result.Balance });

        return Ok(new { message = result.Message, balance = result.Balance });
    }

    /// <summary>Get transaction history (paginated).</summary>
    [HttpGet("history")]
    public async Task<IActionResult> GetHistory(
        [FromQuery] int page = 1,
        [FromQuery] int size = 20,
        CancellationToken ct = default)
    {
        var userId = AuthService.GetUserId(User);
        var transactions = await _wallet.GetTransactionsAsync(userId, Math.Max(1, page), Math.Clamp(size, 1, 100), ct);

        return Ok(new
        {
            transactions = transactions.Select(t => new
            {
                type = t.Type,
                amount = t.Amount,
                balanceAfter = t.BalanceAfter,
                referenceId = t.ReferenceId,
                description = t.Description,
                createdAt = t.CreatedAt
            }),
            page,
            size,
            hasMore = transactions.Count == size
        });
    }

    // ── u2Coin Purchase ──────────────────────────────────────────────────

    /// <summary>Get available coin packages.</summary>
    [HttpGet("packages")]
    [AllowAnonymous]
    public IActionResult GetPackages()
    {
        var packages = _wallet.GetCoinPackages().Select(p => new
        {
            id = p.Id,
            name = p.Name,
            coinAmount = p.CoinAmount,
            priceCents = p.PriceCents,
            priceUsd = p.PriceCents / 100.0,
        });
        return Ok(new { packages, customPricePerCoin = 0.005 });
    }

    /// <summary>Buy u2Coin via Stripe (credit card).</summary>
    [HttpPost("buy/stripe")]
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
    [HttpPost("buy/crypto")]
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
