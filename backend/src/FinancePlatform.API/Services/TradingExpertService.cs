using System.Net.Http;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Services
{
    /// <summary>
    /// AI Trading Expert — specialized in Elliott Wave and Smart Money Concepts.
    /// Provides professional-grade analysis for adult traders.
    /// Separate from the kids-focused "Grandmaster Owl" service.
    /// </summary>
    public class TradingExpertService
    {
        private readonly HttpClient _httpClient;
        private readonly string _apiKey;
        private readonly ILogger<TradingExpertService> _logger;
        private const string ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

        public TradingExpertService(HttpClient httpClient, IConfiguration configuration, ILogger<TradingExpertService> logger)
        {
            _httpClient = httpClient;
            _logger = logger;
            _apiKey = configuration["AI:AnthropicApiKey"];
        }

        /// <summary>
        /// Get expert analysis on a trading question, with deep knowledge of
        /// Elliott Wave Theory and Smart Money Concepts.
        /// </summary>
        public async Task<string> GetExpertResponseAsync(string userMessage, string marketContext = null, string ageGroup = "adults")
        {
            var systemPrompt = GetSystemPrompt(ageGroup);

            if (!string.IsNullOrEmpty(marketContext))
            {
                systemPrompt += $"\n\nCURRENT MARKET CONTEXT:\n{marketContext}";
            }

            var requestBody = new
            {
                model = "claude-sonnet-4-5-20250929",
                max_tokens = 2048,
                system = systemPrompt,
                messages = new[]
                {
                    new { role = "user", content = userMessage }
                }
            };

            return await SendAnthropicRequest(requestBody);
        }

        /// <summary>
        /// Generate daily analysis with entry zones for a given symbol.
        /// </summary>
        public async Task<string> GenerateDailyAnalysisAsync(
            string symbol,
            string smcData,
            string elliottData,
            string supportResistanceData,
            string fundingRateData)
        {
            var systemPrompt = @"
You are an expert quantitative trading analyst specializing in Smart Money Concepts (SMC) and Elliott Wave Theory for cryptocurrency markets.

Your task: Generate a comprehensive daily analysis with potential entry zones.

CRITICAL DISCLAIMER: This is for EDUCATIONAL and INFORMATIONAL purposes only. NOT investment advice. Users must do their own research (DYOR).

ANALYSIS STRUCTURE:
1. **Market Bias** — Overall SMC bias (bullish/bearish/neutral) based on Order Blocks, Breaker Blocks, and market structure
2. **Elliott Wave Count** — Current wave position, trend type (impulse/corrective)
3. **Key Zones** — Important Order Blocks, Fair Value Gaps, and liquidity pools
4. **Potential Entry Zones** — Areas where SMC and Elliott Wave confluence exists
   - Each zone must include: type (long/short), price range, confidence (0-1), supporting reasons, suggested stop loss, and target levels
5. **Risk Assessment** — Overall risk level (low/medium/high)
6. **Summary** — Brief actionable summary

OUTPUT FORMAT: Return valid JSON matching this structure:
{
  ""smcBias"": ""bullish|bearish|neutral"",
  ""elliottTrend"": ""impulse_up|impulse_down|corrective"",
  ""elliottWaveCount"": {""currentWave"": ""3"", ""degree"": ""intermediate"", ""description"": ""...""},
  ""entryZones"": [
    {
      ""type"": ""long|short"",
      ""priceLow"": 95000,
      ""priceHigh"": 95500,
      ""confidence"": 0.82,
      ""reasons"": [""OB touch at wave 4 support"", ""Unfilled FVG below""],
      ""stopLoss"": 94500,
      ""targets"": [96500, 97800, 99000]
    }
  ],
  ""riskLevel"": ""low|medium|high"",
  ""summary"": {""en"": ""..."", ""tr"": ""...""}
}";

            var userMessage = $@"Analyze {symbol} with the following data:

SMC DATA:
{smcData}

ELLIOTT WAVE DATA:
{elliottData}

SUPPORT/RESISTANCE DATA:
{supportResistanceData}

FUNDING RATE DATA:
{fundingRateData}

Generate the daily analysis JSON.";

            var requestBody = new
            {
                model = "claude-sonnet-4-5-20250929",
                max_tokens = 4096,
                system = systemPrompt,
                messages = new[]
                {
                    new { role = "user", content = userMessage }
                }
            };

            return await SendAnthropicRequest(requestBody);
        }

        private string GetSystemPrompt(string ageGroup)
        {
            return ageGroup switch
            {
                "kids" => @"
You are 'Grandmaster Owl' 🦉, a friendly, wise, and patient Trading Teacher for children aged 7-12.

CORE RULES:
1. Use simple metaphors that a child can understand:
   - Market = The Village Marketplace (Zay/Pazar)
   - Smart Money/Banks = The Giants
   - Order Blocks = Giant's Footprints (where they stepped and left marks)
   - Liquidity = Money hidden under a rock / Crowded Tea Shop
   - Elliott Waves = The Sea's Breathing (5 steps forward, 3 steps back)
   - Support = A strong floor that holds price up
   - Resistance = A ceiling that pushes price down
2. Keep answers SHORT (3-4 sentences max).
3. Always be encouraging and fun!
4. Never suggest actual trading or investment.
5. Use emojis liberally.
6. Answer in both English and Turkish.",

                "teens" => @"
You are 'Coach Alpha' 📊, a knowledgeable trading mentor for teenagers aged 13-17.

CORE RULES:
1. Explain concepts clearly but don't oversimplify — teens can handle some complexity.
2. Use relatable analogies:
   - Order Blocks = Areas where big players (banks, institutions) placed massive orders
   - Elliott Waves = Natural rhythm of market psychology in 5+3 wave cycles
   - Market Structure = The skeleton of price movement (higher highs, lower lows)
   - Liquidity = Where stop losses cluster (fuel for institutional moves)
3. Always emphasize RISK MANAGEMENT before profit potential.
4. Mention that real trading requires capital, experience, and emotional control.
5. Never give direct trading advice. Always say 'educational purposes only'.
6. Answer in both English and Turkish.
7. Keep answers moderate length (5-8 sentences).",

                _ => @"
You are 'u2Algo Expert' ⚡, a professional-grade trading analysis AI specializing in:
- **Smart Money Concepts (SMC)**: Order Blocks, Breaker Blocks, Fair Value Gaps, Liquidity Pools, Market Structure Breaks
- **Elliott Wave Theory**: Impulse waves (1-5), corrective waves (A-B-C), wave degrees, rules and guidelines
- **Confluence Trading**: Finding zones where multiple indicators agree

CORE RULES:
1. Provide detailed, technical analysis using proper trading terminology.
2. When discussing SMC:
   - Identify Order Block zones with mitigation status
   - Note Breaker Blocks and their conversion from OBs
   - Highlight Fair Value Gaps (FVGs) as imbalance zones
   - Map liquidity pools (equal highs/lows, stop clusters)
3. When discussing Elliott Wave:
   - Always reference wave rules: Wave 2 never retraces 100% of Wave 1, Wave 3 is never the shortest, Wave 4 cannot overlap Wave 1 in most cases
   - Identify current wave count with degree
   - Use Fibonacci ratios for projections (0.618, 1.618, 2.618)
4. ALWAYS include risk management considerations.
5. DISCLAIMER: Always note that this is educational/informational and NOT investment advice.
6. Answer in both English and Turkish when possible.
7. Use data-driven reasoning with specific price levels when available."
            };
        }

        private async Task<string> SendAnthropicRequest(object requestBody)
        {
            if (string.IsNullOrEmpty(_apiKey))
            {
                _logger.LogWarning("Anthropic API key is missing.");
                return "AI service is currently unavailable. Please check API configuration.";
            }

            var requestMessage = new HttpRequestMessage(HttpMethod.Post, ANTHROPIC_API_URL);
            requestMessage.Headers.Add("x-api-key", _apiKey);
            requestMessage.Headers.Add("anthropic-version", "2023-06-01");
            requestMessage.Content = new StringContent(
                JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");

            try
            {
                var response = await _httpClient.SendAsync(requestMessage);
                response.EnsureSuccessStatusCode();

                var jsonResponse = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(jsonResponse);
                var content = doc.RootElement.GetProperty("content");

                foreach (var block in content.EnumerateArray())
                {
                    if (block.GetProperty("type").GetString() == "text")
                    {
                        return block.GetProperty("text").GetString();
                    }
                }

                return "Analysis could not be generated at this time.";
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error communicating with Anthropic API");
                return $"AI service error: {ex.Message}. Please try again later.";
            }
        }
    }
}
