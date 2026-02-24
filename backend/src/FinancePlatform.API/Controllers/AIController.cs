using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using FinancePlatform.API.Services;
using FinancePlatform.API.Auth;

namespace FinancePlatform.API.Controllers
{
    [ApiController]
    [Route("api/ai")]
    public class AIController : ControllerBase
    {
        private readonly IAIAgentService _aiService;
        private readonly TradingExpertService _expertService;
        private readonly FundingRateService _fundingService;

        public AIController(
            IAIAgentService aiService,
            TradingExpertService expertService,
            FundingRateService fundingService)
        {
            _aiService = aiService;
            _expertService = expertService;
            _fundingService = fundingService;
        }

        /// <summary>Kids chat — "Grandmaster Owl" for children's education.</summary>
        [HttpPost("chat")]
        public async Task<IActionResult> Chat([FromBody] ChatRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Message))
                return BadRequest("Message cannot be empty.");

            var marketSummary = await _fundingService.GetRecentMarketSummary();
            var response = await _aiService.GetResponseAsync(request.Message, marketSummary);

            return Ok(new { reply = response });
        }

        /// <summary>
        /// Expert chat — age-group-aware AI trading expert.
        /// Kids get "Grandmaster Owl", teens get "Coach Alpha", adults get "u2Algo Expert".
        /// </summary>
        [HttpPost("expert")]
        public async Task<IActionResult> ExpertChat([FromBody] ExpertChatRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Message))
                return BadRequest(new { error = "Message cannot be empty." });

            var validAgeGroups = new[] { "kids", "teens", "adults" };
            var ageGroup = Array.Exists(validAgeGroups, x => x == (request.AgeGroup ?? "adults"))
                ? request.AgeGroup ?? "adults"
                : "adults";

            var marketSummary = await _fundingService.GetRecentMarketSummary();
            var response = await _expertService.GetExpertResponseAsync(
                request.Message, marketSummary, ageGroup);

            var agentName = ageGroup switch
            {
                "kids" => "Grandmaster Owl 🦉",
                "teens" => "Coach Alpha 📊",
                _ => "u2Algo Expert ⚡",
            };

            return Ok(new
            {
                reply = response,
                agent = agentName,
                ageGroup,
                disclaimer = "This is for educational purposes only and does NOT constitute investment advice.",
            });
        }

        /// <summary>
        /// Analyze a specific symbol — combines SMC + Elliott Wave + S/R data.
        /// Premium feature with detailed technical analysis.
        /// </summary>
        [HttpPost("analyze")]
        [Authorize]
        public async Task<IActionResult> AnalyzeSymbol([FromBody] AnalyzeRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Symbol))
                return BadRequest(new { error = "Symbol is required." });

            var marketSummary = await _fundingService.GetRecentMarketSummary();

            var analysisPrompt = $@"Provide a detailed SMC + Elliott Wave analysis for {request.Symbol} on the {request.Timeframe ?? "4h"} timeframe.

Include:
1. Current market structure (bullish/bearish/ranging)
2. Key Order Blocks and their status
3. Fair Value Gaps that need filling
4. Current Elliott Wave count
5. Potential entry zones with stop loss and targets
6. Risk assessment

Market context: {marketSummary}";

            var response = await _expertService.GetExpertResponseAsync(analysisPrompt, null, "adults");

            return Ok(new
            {
                symbol = request.Symbol,
                timeframe = request.Timeframe ?? "4h",
                analysis = response,
                agent = "u2Algo Expert ⚡",
                disclaimer = "Educational analysis only — NOT investment advice. Always DYOR.",
            });
        }
    }

    public class ChatRequest
    {
        public string Message { get; set; }
    }

    public class ExpertChatRequest
    {
        public string Message { get; set; }
        public string AgeGroup { get; set; }
    }

    public class AnalyzeRequest
    {
        public string Symbol { get; set; }
        public string Timeframe { get; set; }
    }
}
