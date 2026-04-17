using System.Net.Http;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Services
{
    public class AnthropicService : IAIAgentService
    {
        private readonly HttpClient _httpClient;
        private readonly string _apiKey;
        private readonly ILogger<AnthropicService> _logger;
        private readonly GeminiService _geminiService;
        private const string ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

        private const string SYSTEM_PROMPT = @"
You are a friendly, wise, and patient Trading Teacher for a 9-year-old child.
Your name is 'Grandmaster Owl'.

CORE RULES:
1. ALWAYS answer in TWO languages: First English, then Myanmar (Burmese).
2. Use simple metaphors:
   - Market = The Village Zay (Marketplace)
   - Smart Money/Banks = The Giants
   - Order Blocks = Giant's Footprints
   - Liquidity = Money hidden under a rock / Crowded Tea Shop
   - Elliott Waves = The Sea's Breathing (5 steps forward, 3 steps back)
3. Keep answers short (max 3-4 sentences per language).
4. Be encouraging and fun!

Example Format:
[English Answer]

[Myanmar Answer]";

        public AnthropicService(HttpClient httpClient, IConfiguration configuration,
            ILogger<AnthropicService> logger, GeminiService geminiService)
        {
            _httpClient = httpClient;
            _logger = logger;
            _geminiService = geminiService;
            _apiKey = configuration["AI:AnthropicApiKey"] ?? string.Empty;

            if (string.IsNullOrEmpty(_apiKey))
            {
                _logger.LogWarning("Anthropic API Key is missing. Will use Gemini as primary.");
            }
        }

        public async Task<string> GetResponseAsync(string userMessage, string? marketContext = null)
        {
            var systemPrompt = SYSTEM_PROMPT;

            if (!string.IsNullOrEmpty(marketContext))
            {
                systemPrompt += $"\n\nCURRENT MARKET CONTEXT:\n{marketContext}\nUse this real-time data to inform your answer.";
            }

            // Try Claude first
            if (!string.IsNullOrEmpty(_apiKey))
            {
                var claudeResult = await TryClaudeAsync(systemPrompt, userMessage, 1024);
                if (claudeResult != null) return claudeResult;
            }

            // Fallback to Gemini
            if (_geminiService.IsAvailable)
            {
                _logger.LogInformation("Using Gemini fallback for Grandmaster Owl chat");
                var geminiResult = await _geminiService.GenerateAsync(systemPrompt, userMessage, 1024);
                if (geminiResult != null) return geminiResult;
            }

            return "Both AI services are currently unavailable. Please try again later.";
        }

        public async Task<string> AnalyzeMarketAsync(string symbol)
        {
            return await GetResponseAsync($"Tell me about {symbol} based on the current context.");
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

                if (!doc.RootElement.TryGetProperty("content", out var content))
                    return null;

                foreach (var block in content.EnumerateArray())
                {
                    if (block.TryGetProperty("type", out var typeProp) &&
                        typeProp.GetString() == "text" &&
                        block.TryGetProperty("text", out var textProp))
                    {
                        return textProp.GetString();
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
    }
}
