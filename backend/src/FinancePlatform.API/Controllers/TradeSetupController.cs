using System;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class TradeSetupController : ControllerBase
{
    private readonly FundingMsbSetupService _setupService;
    private readonly ILogger<TradeSetupController> _logger;

    public TradeSetupController(FundingMsbSetupService setupService, ILogger<TradeSetupController> logger)
    {
        _setupService = setupService;
        _logger = logger;
    }

    /// <summary>
    /// Scan for Funding Rate + MSB trade setups.
    /// When HTF funding rate is negative (red candle closed), looks for bullish MSB on LTF to build LONG setup.
    /// </summary>
    [HttpGet("funding-msb")]
    public async Task<IActionResult> ScanFundingMsb(
        [FromQuery] string symbol = "BTCUSDT",
        [FromQuery] string htf = "1d",
        [FromQuery] string ltf = "1h",
        [FromQuery] int lookback = 500,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _setupService.ScanForSetupsAsync(
                symbol, htf, ltf, lookback, cancellationToken);

            Response.Headers["Cache-Control"] = "public, max-age=120";
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Trade setup scan failed for {Symbol} {Htf}/{Ltf}", symbol, htf, ltf);
            return StatusCode(502, new { error = "Trade setup scan failed. Please try again." });
        }
    }

    /// <summary>
    /// Get the most recent active setup (if any) for quick chart overlay.
    /// </summary>
    [HttpGet("funding-msb/active")]
    public async Task<IActionResult> GetActiveFundingMsb(
        [FromQuery] string symbol = "BTCUSDT",
        [FromQuery] string htf = "1d",
        [FromQuery] string ltf = "1h",
        CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _setupService.ScanForSetupsAsync(
                symbol, htf, ltf, 500, cancellationToken);

            var activeSetup = result.Setups.Count > 0 ? result.Setups[0] : null;

            return Ok(new
            {
                setupPhaseActive = result.SetupPhaseActive,
                fundingRate = result.LastFundingRate,
                setup = activeSetup
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Active setup scan failed for {Symbol} {Htf}/{Ltf}", symbol, htf, ltf);
            return StatusCode(502, new { error = "Active setup scan failed. Please try again." });
        }
    }
}
