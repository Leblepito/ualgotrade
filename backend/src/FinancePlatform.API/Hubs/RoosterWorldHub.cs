using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;

namespace FinancePlatform.API.Hubs;

/// <summary>
/// WebSocket hub for RoosterVerse multiplayer.
/// Zone-based broadcasting — players only see others in the same zone.
/// Tick rate: 10 Hz (100ms). Clients interpolate at 60 FPS.
/// </summary>
public sealed class RoosterWorldHub
{
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<string, PlayerSession>> _zones = new();
    private readonly ConcurrentDictionary<string, PlayerSession> _sessions = new();
    private readonly JsonSerializerOptions _jsonOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    public sealed class PlayerSession
    {
        public required string ClientId { get; init; }
        public required Guid UserId { get; init; }
        public required WebSocket Socket { get; init; }
        public string Zone { get; set; } = "village_square";
        public string Name { get; set; } = "";
        public string Breed { get; set; } = "betong";
        public int Level { get; set; } = 1;
        public float PosX { get; set; }
        public float PosY { get; set; }
        public float PosZ { get; set; }
        public float Rotation { get; set; }
        public string Animation { get; set; } = "idle";
        public string? AppearanceJson { get; set; }
        public string[] EquippedItems { get; set; } = [];
        public DateTimeOffset LastMessage { get; set; } = DateTimeOffset.UtcNow;
    }

    public int OnlineCount => _sessions.Count;
    public IReadOnlyDictionary<string, int> ZoneCounts =>
        _zones.ToDictionary(z => z.Key, z => z.Value.Count);

    public async Task AcceptAsync(WebSocket ws, Guid userId, string clientId, CancellationToken ct)
    {
        var session = new PlayerSession
        {
            ClientId = clientId,
            UserId = userId,
            Socket = ws,
        };

        _sessions[clientId] = session;
        AddToZone(session, "village_square");

        await SendAsync(ws, new { type = "welcome", clientId, zone = "village_square" }, ct);

        var buffer = new byte[4096];
        try
        {
            while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
            {
                var result = await ws.ReceiveAsync(buffer, ct);
                if (result.MessageType == WebSocketMessageType.Close) break;
                if (result.MessageType != WebSocketMessageType.Text) continue;

                session.LastMessage = DateTimeOffset.UtcNow;
                var text = Encoding.UTF8.GetString(buffer, 0, result.Count);

                try
                {
                    using var doc = JsonDocument.Parse(text);
                    var msgType = doc.RootElement.GetProperty("type").GetString();
                    await HandleMessage(session, msgType!, doc.RootElement, ct);
                }
                catch (JsonException) { /* ignore malformed */ }
            }
        }
        finally
        {
            RemoveFromZone(session);
            _sessions.TryRemove(clientId, out _);
            await BroadcastToZone(session.Zone, new { type = "player-leave", playerId = clientId }, ct);
        }
    }

    private async Task HandleMessage(PlayerSession session, string type, JsonElement root, CancellationToken ct)
    {
        switch (type)
        {
            case "move":
                session.PosX = root.GetProperty("pos").EnumerateArray().ElementAt(0).GetSingle();
                session.PosY = root.GetProperty("pos").EnumerateArray().ElementAt(1).GetSingle();
                session.PosZ = root.GetProperty("pos").EnumerateArray().ElementAt(2).GetSingle();
                session.Rotation = root.GetProperty("rot").GetSingle();
                session.Animation = root.GetProperty("anim").GetString() ?? "idle";

                await BroadcastToZone(session.Zone, new
                {
                    type = "player-move",
                    playerId = session.ClientId,
                    pos = new[] { session.PosX, session.PosY, session.PosZ },
                    rot = session.Rotation,
                    anim = session.Animation,
                }, ct, exclude: session.ClientId);
                break;

            case "zone-enter":
                var newZone = root.GetProperty("zoneId").GetString()!;
                var oldZone = session.Zone;
                RemoveFromZone(session);
                AddToZone(session, newZone);
                await BroadcastToZone(oldZone, new { type = "player-leave", playerId = session.ClientId }, ct);
                await BroadcastToZone(newZone, new { type = "player-join", player = SnapshotFrom(session) }, ct, exclude: session.ClientId);

                // Send existing players in new zone to this client
                if (_zones.TryGetValue(newZone, out var zone))
                {
                    var players = zone.Values.Where(p => p.ClientId != session.ClientId).Select(SnapshotFrom).ToArray();
                    await SendAsync(session.Socket, new { type = "world-state", players, tick = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() }, ct);
                }
                break;

            case "chat":
                var text = root.GetProperty("text").GetString() ?? "";
                if (text.Length > 200) text = text[..200];
                await BroadcastToZone(session.Zone, new
                {
                    type = "chat-msg",
                    senderId = session.ClientId,
                    name = session.Name,
                    text,
                }, ct);
                break;

            case "emote":
                var emoteId = root.GetProperty("emoteId").GetString() ?? "";
                await BroadcastToZone(session.Zone, new
                {
                    type = "emote",
                    playerId = session.ClientId,
                    emoteId,
                }, ct);
                break;

            case "identify":
                session.Name = root.GetProperty("name").GetString() ?? "Niwatori";
                session.Breed = root.GetProperty("breed").GetString() ?? "betong";
                session.Level = root.TryGetProperty("level", out var lvl) ? lvl.GetInt32() : 1;
                session.AppearanceJson = root.TryGetProperty("appearance", out var app) ? app.GetRawText() : null;
                await BroadcastToZone(session.Zone, new { type = "player-join", player = SnapshotFrom(session) }, ct, exclude: session.ClientId);
                break;

            case "ping":
                await SendAsync(session.Socket, new { type = "pong" }, ct);
                break;
        }
    }

    // --- Zone management ---

    private void AddToZone(PlayerSession session, string zone)
    {
        session.Zone = zone;
        var dict = _zones.GetOrAdd(zone, _ => new ConcurrentDictionary<string, PlayerSession>());
        dict[session.ClientId] = session;
    }

    private void RemoveFromZone(PlayerSession session)
    {
        if (_zones.TryGetValue(session.Zone, out var dict))
        {
            dict.TryRemove(session.ClientId, out _);
            if (dict.IsEmpty) _zones.TryRemove(session.Zone, out _);
        }
    }

    // --- Broadcasting ---

    public async Task BroadcastToZone(string zone, object data, CancellationToken ct, string? exclude = null)
    {
        if (!_zones.TryGetValue(zone, out var dict)) return;
        var json = JsonSerializer.SerializeToUtf8Bytes(data, _jsonOpts);
        var segment = new ArraySegment<byte>(json);

        var tasks = dict.Values
            .Where(s => s.ClientId != exclude && s.Socket.State == WebSocketState.Open)
            .Select(s => s.Socket.SendAsync(segment, WebSocketMessageType.Text, true, ct).AsTask());

        await Task.WhenAll(tasks);
    }

    private async Task SendAsync(WebSocket ws, object data, CancellationToken ct)
    {
        if (ws.State != WebSocketState.Open) return;
        var json = JsonSerializer.SerializeToUtf8Bytes(data, _jsonOpts);
        await ws.SendAsync(json, WebSocketMessageType.Text, true, ct);
    }

    private object SnapshotFrom(PlayerSession s) => new
    {
        id = s.ClientId,
        name = s.Name,
        breed = s.Breed,
        level = s.Level,
        pos = new[] { s.PosX, s.PosY, s.PosZ },
        rot = s.Rotation,
        anim = s.Animation,
        appearance = s.AppearanceJson,
        equippedItems = s.EquippedItems,
        zone = s.Zone,
    };

    // --- Cleanup stale connections ---

    public async Task CleanupStaleAsync(CancellationToken ct)
    {
        var threshold = DateTimeOffset.UtcNow.AddSeconds(-30);
        var stale = _sessions.Values.Where(s => s.LastMessage < threshold).ToList();
        foreach (var s in stale)
        {
            RemoveFromZone(s);
            _sessions.TryRemove(s.ClientId, out _);
            if (s.Socket.State == WebSocketState.Open)
            {
                try { await s.Socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "timeout", ct); }
                catch { /* swallow */ }
            }
            await BroadcastToZone(s.Zone, new { type = "player-leave", playerId = s.ClientId }, ct);
        }
    }
}
