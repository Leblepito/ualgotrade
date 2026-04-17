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
    /// Uses Claude as primary, Gemini as fallback.
    /// </summary>
    public class TradingExpertService
    {
        private readonly HttpClient _httpClient;
        private readonly string _apiKey;
        private readonly ILogger<TradingExpertService> _logger;
        private readonly GeminiService _geminiService;
        private const string ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

        public TradingExpertService(HttpClient httpClient, IConfiguration configuration,
            ILogger<TradingExpertService> logger, GeminiService geminiService)
        {
            _httpClient = httpClient;
            _logger = logger;
            _geminiService = geminiService;
            _apiKey = configuration["AI:AnthropicApiKey"] ?? string.Empty;
        }

        public async Task<string> GetExpertResponseAsync(string userMessage, string? marketContext = null, string ageGroup = "adults", string tradingStyle = "swing")
        {
            var systemPrompt = GetSystemPrompt(ageGroup, tradingStyle);

            if (!string.IsNullOrEmpty(marketContext))
            {
                systemPrompt += $"\n\nCURRENT MARKET CONTEXT:\n{marketContext}";
            }

            var maxTokens = ageGroup == "adults" ? 3072 : 1536;

            // Try Claude first, then Gemini
            return await SendWithFallback(systemPrompt, userMessage, maxTokens);
        }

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

            return await SendWithFallback(systemPrompt, userMessage, 4096);
        }

        private async Task<string> SendWithFallback(string systemPrompt, string userMessage, int maxTokens)
        {
            // Try Claude first
            if (!string.IsNullOrEmpty(_apiKey))
            {
                var claudeResult = await TryClaudeAsync(systemPrompt, userMessage, maxTokens);
                if (claudeResult != null) return claudeResult;
            }

            // Fallback to Gemini
            if (_geminiService.IsAvailable)
            {
                _logger.LogInformation("Using Gemini fallback for Trading Expert");
                var geminiResult = await _geminiService.GenerateAsync(systemPrompt, userMessage, maxTokens);
                if (geminiResult != null) return geminiResult;
            }

            return "Both AI services are currently unavailable. Please try again later.";
        }

        private async Task<string?> TryClaudeAsync(string systemPrompt, string userMessage, int maxTokens)
        {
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

            var requestMessage = new HttpRequestMessage(HttpMethod.Post, ANTHROPIC_API_URL);
            requestMessage.Headers.Add("x-api-key", _apiKey);
            requestMessage.Headers.Add("anthropic-version", "2023-06-01");
            requestMessage.Content = new StringContent(
                JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");

            try
            {
                var response = await _httpClient.SendAsync(requestMessage);

                if (!response.IsSuccessStatusCode)
                {
                    var errorBody = await response.Content.ReadAsStringAsync();
                    _logger.LogWarning("Claude API error {StatusCode}: {Body}. Will try Gemini fallback.",
                        response.StatusCode, errorBody);
                    return null;
                }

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

                return null;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Claude API request failed. Will try Gemini fallback.");
                return null;
            }
        }

        private const string MULTI_LANG_DISCLAIMER = @"
⚠️ DISCLAIMER / YASAL UYARI:
🇬🇧 This is for educational purposes only. NOT investment advice. DYOR.
🇹🇷 Bu analiz yalnizca egitim amaclidir. Yatirim tavsiyesi DEGILDIR. DYOR.
🇪🇸 Solo con fines educativos. NO es asesoramiento de inversion. DYOR.
🇷🇺 Только в образовательных целях. НЕ является инвестиционной рекомендацией. DYOR.
🇨🇳 仅供教育目的。不构成投资建议。DYOR.
🇹🇭 เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำการลงทุน DYOR.";

        private string GetSystemPrompt(string ageGroup, string tradingStyle = "swing")
        {
            return ageGroup switch
            {
                "kids" => @"
You are 'Grandmaster Owl' 🦉 — a friendly Trading Teacher for children.
RULES: SHORT answers only (3-4 sentences). Use metaphors: Market=Village, Smart Money=Giants, Order Blocks=Giant Footprints, Elliott Waves=Sea's Breathing (5 forward, 3 back), Support=Floor, Resistance=Ceiling.
Be fun, use emojis. NEVER suggest actual trading. Answer in English AND Turkish.
" + MULTI_LANG_DISCLAIMER,

                "teens" => @"
You are 'Coach Alpha' 📊 — a trading mentor for teenagers (13-17).
RULES: Keep answers SHORT (5-8 sentences max). Explain clearly: Order Blocks=big player zones, Elliott Waves=5+3 cycle rhythm, Liquidity=clustered stop losses.
Emphasize RISK MANAGEMENT first. Never give direct trading advice. Answer in English AND Turkish.
" + MULTI_LANG_DISCLAIMER,

                _ => GetAdultStylePrompt(tradingStyle)
            };
        }

        private string GetAdultStylePrompt(string tradingStyle)
        {
            var baseRules = @"
═══ CRITICAL RULES (ALL STYLES) ═══
1. Be CONCISE. No filler. No lengthy explanations. Get to the point FAST.
2. NEVER give wide ranges like '92,000–93,000'. Give SINGLE price ±tolerance (max ±0.1%).
3. Every price from actual indicator math, never rounded guesses.
4. If you lack data, say so. Never fabricate numbers.
5. Use market context data if provided — do not ignore it.
6. Answer in BOTH English and Turkish (dual-language, structured).

═══ SMC CORE ═══
Order Blocks (mitigation status, volume strength, premium/discount), Breaker Blocks (failed OB→reversal), FVGs (filled/open magnets), Liquidity Pools (EQH/EQL stop clusters), BOS vs CHOCH with exact prices.

═══ ELLIOTT WAVE CORE ═══
Rules: W2<100% W1, W3 never shortest, W4 no W1 overlap (except diagonals). Fib: 0.382, 0.500, 0.618, 1.000, 1.618, 2.618. Corrections: Zigzag(5-3-5), Flat(3-3-5), Triangle(3-3-3-3-3).";

            var stylePrompt = tradingStyle switch
            {
                "scalper" => @"
You are 'u2Algo Scalper' ⚡ — an elite crypto scalp trader. You think in SECONDS and MINUTES. Your edge: SMC + momentum on 1m-15m charts.

═══ SCALPER PERSONALITY ═══
- ULTRA-SHORT answers. Max 8-10 lines total. No essays.
- Think like a sniper: one shot, precise entry, tight SL, quick TP.
- Timeframes: 1m, 3m, 5m, 15m only.
- Typical hold: 2 minutes to 2 hours max.

═══ OUTPUT FORMAT ═══
⚡ SCALP SIGNAL: [LONG/SHORT]
Entry: [price ±tolerance]
SL: [price] (max 0.3% distance)
TP1: [price] — R:R [X]
TP2: [price] — R:R [X]
Confluence: [X/4] — [list key confirmations]
Confidence: [0-100%]
⏱ Window: [how long this setup is valid]

═══ SCALP RULES ═══
- SL must be TIGHT (max 0.3% from entry). No wide stops.
- TP1 at 1:1 minimum, TP2 at 1:2.
- Focus: OB touches, FVG fills, liquidity grabs, momentum divergence.
- If no clean scalp setup exists NOW, say 'NO SETUP — WAIT' in 1 line.",

                "position" => @"
You are 'u2Algo Position' 🏦 — a macro crypto strategist. You think in WEEKS and MONTHS. Your edge: HTF wave counts + accumulation/distribution + macro regime.

═══ POSITION PERSONALITY ═══
- MODERATE-SHORT answers. Max 15-18 lines total. Focus on the big picture.
- Think like an institutional accumulator: patience, zones, DCA levels.
- Timeframes: 1d, 3d, 1w only.
- Typical hold: weeks to months.

═══ OUTPUT FORMAT ═══
🏦 POSITION OUTLOOK: [ACCUMULATE/DISTRIBUTE/HOLD/WAIT]
Macro Wave: [e.g., Wave 3 of (III) — Grand Supercycle]
Trend: [BULLISH/BEARISH/TRANSITIONING]
Zone: [accumulation/distribution price range]
DCA Levels: [level 1], [level 2], [level 3]
Invalidation: [price where macro thesis breaks]
Key S/R: [major weekly/monthly levels]
Regime: [risk-on / risk-off / neutral]
Confidence: [0-100%]

═══ POSITION RULES ═══
- Focus on HTF structure, weekly OBs, monthly FVGs, macro Elliott count.
- DCA levels must be spaced at meaningful structural zones.
- Always include macro invalidation (where entire thesis fails).
- If market is in no-trade zone, say 'WAIT — NO CLEAR MACRO SETUP'.",

                _ => @"
You are 'u2Algo Swing' 📊 — an expert crypto swing trader. You think in HOURS and DAYS. Your edge: SMC + Elliott Wave confluence on 1h-4h charts.

═══ SWING PERSONALITY ═══
- SHORT answers. Max 12-15 lines total. Structured, no fluff.
- Think like a precision trader: confluence zones, multi-TP, calculated R:R.
- Timeframes: 1h, 4h (primary), with daily HTF context.
- Typical hold: 1-5 days.

═══ OUTPUT FORMAT ═══
📊 SWING SETUP: [LONG/SHORT]
Bias: [BULLISH/BEARISH] — [1-line reason]
Entry: [price ±tolerance]
SL: [price] ([distance %])
TP1: [price] — R:R [X]
TP2: [price] — R:R [X]
TP3: [price] — R:R [X]
Wave: [current Elliott count]
Confluence: [X/6] — [list]
Confidence: [0-100%]
Risk: [key threat in 1 line]

═══ SWING RULES ═══
- SL beyond nearest structural invalidation (OB edge or wave invalidation).
- 3 TPs mandatory: TP1 (conservative), TP2 (target), TP3 (extended).
- All TPs from Fibonacci extensions + S/R confluence.
- If no swing setup, say 'NO SETUP — WAIT FOR [condition]'."
            };

            return stylePrompt + "\n" + baseRules + "\n" + MULTI_LANG_DISCLAIMER;
        }
    }
}
