using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Services;

namespace FinancePlatform.API.Controllers
{
    [ApiController]
    [Route("api/performance")]
    [Authorize]
    public class PerformanceController : ControllerBase
    {
        private readonly AiSidecarClient _aiClient;

        public PerformanceController(AiSidecarClient aiClient)
        {
            _aiClient = aiClient;
        }

        /// <summary>Get performance metrics and equity curve.</summary>
        [HttpGet]
        public async Task<IActionResult> GetPerformance(
            [FromQuery] int days = 30,
            [FromQuery] string strategyId = "default")
        {
            var result = await _aiClient.GetPerformanceAsync(days, strategyId);
            if (result == null) return StatusCode(503, new { error = "AI Engine unavailable" });
            return Ok(result);
        }

        /// <summary>Get paginated trade history.</summary>
        [HttpGet("trades")]
        public async Task<IActionResult> GetTradeHistory(
            [FromQuery] int page = 1,
            [FromQuery] int size = 20)
        {
            var result = await _aiClient.GetTradeHistoryAsync(page, size);
            if (result == null) return StatusCode(503, new { error = "AI Engine unavailable" });
            return Ok(result);
        }

        /// <summary>Get daily PnL data for equity curve.</summary>
        [HttpGet("daily-pnl")]
        public async Task<IActionResult> GetDailyPnl([FromQuery] int days = 30)
        {
            var result = await _aiClient.GetDailyPnlAsync(days);
            if (result == null) return StatusCode(503, new { error = "AI Engine unavailable" });
            return Ok(result);
        }

        /// <summary>Trigger a nightly optimization run.</summary>
        [HttpPost("optimize")]
        public async Task<IActionResult> RunOptimization([FromBody] OptimizationRequest request)
        {
            var result = await _aiClient.RunOptimizationAsync(request?.StrategyId ?? "default");
            if (result == null) return StatusCode(503, new { error = "AI Engine unavailable" });
            return Ok(result);
        }
    }

    public class OptimizationRequest
    {
        public required string StrategyId { get; set; }
    }
}
