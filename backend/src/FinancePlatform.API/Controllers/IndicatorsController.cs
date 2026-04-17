using System;
using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.Application.Interfaces;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class IndicatorsController : ControllerBase
    {
        private static readonly Regex ValidTimeframe = new Regex(
            @"^((1|3|5|15|30)m|(1|2|4|6|8|12)h|(1|3)d|1[wM])$",
            RegexOptions.Compiled | RegexOptions.CultureInvariant);

        private readonly ISupportResistanceService _supportResistanceService;
        private readonly IElliottWaveService _elliottWaveService;
        private readonly IMarketStructureService _marketStructureService;

        public IndicatorsController(
            ISupportResistanceService supportResistanceService,
            IElliottWaveService elliottWaveService,
            IMarketStructureService marketStructureService)
        {
            _supportResistanceService = supportResistanceService;
            _elliottWaveService = elliottWaveService;
            _marketStructureService = marketStructureService;
        }

        [HttpGet]
        public IActionResult GetAvailableIndicators()
        {
            return Ok(new[]
            {
                new { id = "support-resistance", name = "Support / Resistance", kind = "overlay" },
                new { id = "market-structure", name = "Market Structure", kind = "structure" },
                new { id = "elliott-wave", name = "Elliott Wave", kind = "pattern" }
            });
        }

        [HttpGet("support-resistance/{symbol}")]
        public async Task<IActionResult> GetSupportResistance(
            [Required] string symbol,
            [FromQuery] string interval = "1h",
            [FromQuery] float multiplicativeFactor = 8.0f,
            [FromQuery] int atrLength = 50,
            [FromQuery] int extendLast = 4,
            [FromQuery][Range(1, 1000)] int limit = 500)
        {
            if (!ValidTimeframe.IsMatch(interval ?? ""))
                return BadRequest(new { error = "Invalid interval. Valid values: 1m,3m,5m,15m,30m,1h,2h,4h,6h,8h,12h,1d,3d,1w,1M" });
            if (multiplicativeFactor < 0.1f || multiplicativeFactor > 100.0f)
                return BadRequest(new { error = "multiplicativeFactor must be between 0.1 and 100." });
            try
            {
                var response = await _supportResistanceService.CalculateSupportResistance(
                    symbol,
                    interval!,
                    multiplicativeFactor,
                    atrLength,
                    extendLast,
                    limit);

                return Ok(response);
            }
            catch (Exception ex)
            {
                return StatusCode(502, new { error = "Support/Resistance calculation failed", detail = ex.Message });
            }
        }

        [HttpGet("elliott-wave/{symbol}")]
        public async Task<IActionResult> GetElliottWave(
            [Required] string symbol,
            [FromQuery] string timeframe = "1h",
            [FromQuery] int length1 = 4,
            [FromQuery] int length2 = 8,
            [FromQuery] int length3 = 16,
            [FromQuery] bool useLength1 = true,
            [FromQuery] bool useLength2 = true,
            [FromQuery] bool useLength3 = true,
            [FromQuery][Range(1, 1000)] int limit = 1000)
        {
            if (!ValidTimeframe.IsMatch(timeframe ?? ""))
                return BadRequest(new { error = "Invalid timeframe. Valid values: 1m,3m,5m,15m,30m,1h,2h,4h,6h,8h,12h,1d,3d,1w,1M" });
            try
            {
                var request = new ElliottWaveRequest
                {
                    Symbol = symbol,
                    Timeframe = timeframe!,
                    Length1 = length1,
                    Length2 = length2,
                    Length3 = length3,
                    UseLength1 = useLength1,
                    UseLength2 = useLength2,
                    UseLength3 = useLength3,
                    Limit = limit
                };

                var response = await _elliottWaveService.CalculateElliottWaves(request);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return StatusCode(502, new { error = "Elliott Wave calculation failed", detail = ex.Message });
            }
        }

        [HttpGet("market-structure/{symbol}")]
        public async Task<IActionResult> GetMarketStructure(
            [Required] string symbol,
            [FromQuery] string timeframe = "1h",
            [FromQuery][Range(1, 1000)] int limit = 500,
            [FromQuery] int zigZagLength = 7,
            [FromQuery] float fibFactor = 0.33f)
        {
            if (!ValidTimeframe.IsMatch(timeframe ?? ""))
                return BadRequest(new { error = "Invalid timeframe. Valid values: 1m,3m,5m,15m,30m,1h,2h,4h,6h,8h,12h,1d,3d,1w,1M" });
            try
            {
                var request = new MarketStructureRequest
                {
                    Symbol = symbol,
                    Timeframe = timeframe!,
                    Limit = limit,
                    ZigZagLength = zigZagLength,
                    FibFactor = fibFactor
                };

                var response = await _marketStructureService.CalculateMarketStructureAsync(request);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return StatusCode(502, new { error = "Market Structure calculation failed", detail = ex.Message });
            }
        }
    }
}
