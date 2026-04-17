using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using FinancePlatform.API.Hubs;

namespace FinancePlatform.API.Services;

/// <summary>
/// Background service that connects to the AI Engine's WebSocket endpoint
/// and broadcasts all agent/trading events to the SwarmHub (frontend) in real-time.
/// Eliminates the need for polling for most updates.
/// </summary>
public sealed class AiEngineWebSocketSubscriber : BackgroundService
{
    private readonly SwarmHub _hub;
    private readonly IConfiguration _config;
    private readonly ILogger<AiEngineWebSocketSubscriber> _logger;
    private readonly string _wsUrl;
    private readonly string? _secret;

    public AiEngineWebSocketSubscriber(SwarmHub hub, IConfiguration config, ILogger<AiEngineWebSocketSubscriber> logger)
    {
        _hub = hub;
        _config = config;
        _logger = logger;

        var baseUrl = config["AiEngine:BaseUrl"] ?? "http://localhost:8000";
        _secret = config["AiEngine:Secret"];

        // Convert http/https to ws/wss
        var wsBase = baseUrl.Replace("http://", "ws://").Replace("https://", "wss://");
        _wsUrl = $"{wsBase}/ws/events?secret={_secret}";
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("AiEngineWebSocketSubscriber starting — target: {WsUrl}", 
            _wsUrl.Replace(_secret ?? "MISSING", "REDACTED"));

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var ws = new ClientWebSocket();
                // Add internal secret header just in case, though query param is used for ws_events
                if (!string.IsNullOrEmpty(_secret))
                    ws.Options.SetRequestHeader("X-Internal-Secret", _secret);

                await ws.ConnectAsync(new Uri(_wsUrl), stoppingToken);
                _logger.LogInformation("Successfully connected to AI Engine WebSocket bridge");

                var buffer = new byte[128 * 1024]; // 128KB buffer for large portfolio snapshots
                while (ws.State == WebSocketState.Open && !stoppingToken.IsCancellationRequested)
                {
                    var result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), stoppingToken);
                    if (result.MessageType == WebSocketMessageType.Close)
                    {
                        _logger.LogWarning("AI Engine WebSocket closed by server");
                        break;
                    }

                    if (result.MessageType == WebSocketMessageType.Text)
                    {
                        var json = Encoding.UTF8.GetString(buffer, 0, result.Count);
                        await ProcessMessageAsync(json, stoppingToken);
                    }
                }
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "AI Engine WebSocket connection error — reconnecting in 5s");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }

    private async Task ProcessMessageAsync(string json, CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            
            if (!root.TryGetProperty("type", out var typeProp)) return;
            var type = typeProp.GetString();
            if (string.IsNullOrEmpty(type)) return;

            // Map AI Engine event types to Frontend-friendly names if needed
            // AI Engine sends: agent:trade.closed, agent:signal.approved, etc.
            // SwarmHub expects an eventType string and data object.
            
            if (root.TryGetProperty("data", out var data))
            {
                // Prefix with swarm: for consistency with existing frontend expectations
                var frontendType = type.StartsWith("agent:") 
                    ? type.Replace("agent:", "swarm:") 
                    : $"swarm:{type}";

                await _hub.BroadcastAsync(frontendType, data, ct);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to process or broadcast AI Engine WS message: {Json}", 
                json.Length > 100 ? json[..100] + "..." : json);
        }
    }
}
