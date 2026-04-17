using System;
using System.Threading.Tasks;
using FinancePlatform.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AnalysisController : ControllerBase
    {
        private readonly IMarketDataProvider _marketDataProvider;
        private readonly ISupportResistanceService _supportResistanceService;
        private readonly ILogger<AnalysisController> _logger;

        public AnalysisController(
            IMarketDataProvider marketDataProvider,
            ISupportResistanceService supportResistanceService,
            ILogger<AnalysisController> logger)
        {
            _marketDataProvider = marketDataProvider;
            _supportResistanceService = supportResistanceService;
            _logger = logger;
        }

        [HttpGet("sr/{symbol}")]
        public async Task<IActionResult> GetSupportResistance(
            string symbol,
            [FromQuery] string interval = "1h",
            [FromQuery] int atrPeriod = 50,
            [FromQuery] float factor = 8.0f)
        {
            try
            {
                var result = await _supportResistanceService.CalculateSupportResistance(
                    symbol, interval, factor, atrPeriod);
                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "S/R analysis failed for {Symbol} {Interval}", symbol, interval);
                return StatusCode(502, new { error = "Analysis calculation failed. Please try again." });
            }
        }
    }
}
