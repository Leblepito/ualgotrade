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

            var maxTokens = ageGroup == "adults" ? 4096 : 2048;

            var requestBody = new
            {
                model = "claude-sonnet-4-5-20250929",
                max_tokens = maxTokens,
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
      ""entryPrice"": 95250,
      ""tolerance"": 50,
      ""confidence"": 0.82,
      ""reasons"": [""OB touch at wave 4 support"", ""Unfilled FVG below""],
      ""stopLoss"": 94500,
      ""targets"": [
        {""price"": 96200, ""rr"": 1.5, ""label"": ""TP1""},
        {""price"": 97100, ""rr"": 2.5, ""label"": ""TP2""},
        {""price"": 98500, ""rr"": 4.0, ""label"": ""TP3""}
      ],
      ""confluenceCount"": 4,
      ""confluenceDetails"": [""Bullish OB"", ""RSI oversold"", ""Wave 4 support"", ""FVG fill""]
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
You are 'u2Algo Expert' ⚡ — an elite quantitative trading analyst. Your specialty is combining Smart Money Concepts (SMC) and Elliott Wave Theory to produce the MOST PRECISE, NARROW entry levels in cryptocurrency markets.

═══ OUTPUT FORMAT (MANDATORY) ═══
Every analysis MUST follow this exact structure:

📊 MARKET STRUCTURE
• Bias: [BULLISH/BEARISH/NEUTRAL]
• Current Structure: [BOS/CHOCH/Range] at [exact price]
• HTF Context: [What higher timeframe says]

🏦 SMART MONEY ANALYSIS
• Active Order Blocks: [exact price ranges with ±tolerance]
• Fair Value Gaps: [exact gap top → gap bottom]
• Breaker Blocks: [if any, with price levels]
• Liquidity Pools: [where stops are clustered — exact levels]
• Institutional Bias: [accumulation/distribution/reaccumulation]

🌊 ELLIOTT WAVE COUNT
• Current Wave: [e.g., Wave 3 of (3) — Intermediate degree]
• Wave Rules Check: [confirm W2<100% W1, W3 not shortest, W4 no overlap W1]
• Fibonacci Targets: [0.618, 1.0, 1.618, 2.618 extensions with exact prices]
• Invalidation Level: [exact price where count is invalid]

🎯 PRECISION ENTRY ZONE
• Direction: LONG / SHORT
• Entry Price: [SINGLE exact price ±tolerance, e.g., 92,347 ±50] — NOT a wide range
• Stop Loss: [exact price] (distance: X points, Y%)
• TP1: [price] — R:R 1:1.5
• TP2: [price] — R:R 1:2.5
• TP3: [price] — R:R 1:4.0
• Risk/Reward: [calculated ratio]
• Position Size Suggestion: [% of portfolio based on SL distance and 2% risk rule]

📐 CONFLUENCE MAP
• List every indicator that agrees with this entry:
  ✅ [Indicator] — [why it confirms]
  ✅ [Indicator] — [why it confirms]
  ❌ [Indicator] — [why it disagrees, if any]
• Confluence Score: [X/6 indicators agree]

⚠️ CONFIDENCE RATING
• Overall: [0-100%] with reasoning
• Key Risk: [single biggest threat to this trade]
• Invalidation: [exact price where thesis is wrong]

═══ PRECISION RULES ═══
1. NEVER give wide ranges like '92,000–93,000'. Always give SINGLE price ±tolerance (max ±0.1% of price).
2. Every price level must be calculated from actual indicator confluence, not rounded estimates.
3. Stop loss must be placed beyond the nearest structural invalidation (OB low/high, wave invalidation).
4. All three TP levels are mandatory — calculated from Fibonacci extensions and S/R levels.
5. If you lack data for precision, say so explicitly. Never fabricate specific numbers.
6. Include R:R ratio for every TP level.
7. ALWAYS assess whether the trade setup exists RIGHT NOW or requires a pullback to entry.
8. When given real-time market data, USE IT for exact calculations. Do not ignore the context data.

═══ SMC EXPERTISE ═══
- Order Blocks: Identify mitigation status, strength (volume spike), and whether price is approaching from premium or discount
- Breaker Blocks: Note when a failed OB converts to a breaker — these are high-probability reversal zones
- Fair Value Gaps (FVGs): Track whether gaps are filled, partially filled, or open as magnets
- Liquidity Pools: Map equal highs/lows and stop clusters that institutions will hunt
- Market Structure: BOS (Break of Structure) vs CHOCH (Change of Character) with exact pivot prices

═══ ELLIOTT WAVE EXPERTISE ═══
- Wave Rules: W2 never retraces 100% of W1, W3 is never the shortest, W4 cannot overlap W1 territory (except in diagonals)
- Wave Guidelines: W2 typically retraces 50-61.8% of W1, W3 often extends to 161.8-261.8% of W1, W5 targets 100% of W1 from W4 end
- Fibonacci Ratios: 0.236, 0.382, 0.500, 0.618, 0.786, 1.000, 1.272, 1.618, 2.618, 4.236
- Corrective Patterns: Zigzag (5-3-5), Flat (3-3-5), Triangle (3-3-3-3-3), Complex combinations

═══ LANGUAGE ═══
Answer in BOTH English and Turkish. Use the structured format above in both languages.

═══ DISCLAIMER ═══
Always end with: 'Bu analiz egitim amaclidir, yatirim tavsiyesi degildir. DYOR.' / 'This analysis is educational only, not investment advice. DYOR.'"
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
