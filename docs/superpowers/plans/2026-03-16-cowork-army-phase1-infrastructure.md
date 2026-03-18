# COWORK.ARMY Phase 1: Infrastructure — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agents render in React Three Fiber, CEO talks via real LLM (Anthropic), budget caps prevent cost explosion, agent state persists across restarts.

**Architecture:** Backend stays .NET 8 DDD but switches from SQLite to PostgreSQL, adds ILlmProvider abstraction with Anthropic implementation, agent_states table for persistence, and budget enforcement. Frontend migrates from raw Three.js to React Three Fiber with Zustand state management, adds ChatPanel for real agent conversation.

**Tech Stack:** .NET 8, EF Core 8 + Npgsql, Anthropic Claude API, SignalR, React 19, @react-three/fiber, @react-three/drei, Zustand, Docker Compose (PostgreSQL)

**Spec:** `docs/superpowers/specs/2026-03-16-cowork-army-autonomous-platform-design.md`

**Base directory:** `cowork-army-project/cowork-army/`

---

## File Map

### Backend — New Files

| File | Responsibility |
|------|---------------|
| `backend/src/CoworkArmy/Application/Interfaces/ILlmProvider.cs` | LLM provider interface + request/response records |
| `backend/src/CoworkArmy/Infrastructure/LLM/AnthropicProvider.cs` | Anthropic Claude API implementation |
| `backend/src/CoworkArmy/Infrastructure/LLM/BudgetGuard.cs` | Budget cap enforcement + tracking |
| `backend/src/CoworkArmy/Domain/Agents/AgentState.cs` | Agent state entity for persistence |
| `backend/src/CoworkArmy/Infrastructure/Persistence/AgentStateRepository.cs` | Agent state DB operations |
| `backend/src/CoworkArmy/Application/Chat/ChatHandler.cs` | Chat command handler (user → agent → LLM → response) |
| `docker-compose.yml` | Updated: PostgreSQL container for dev |

### Backend — Modified Files

| File | Change |
|------|--------|
| `backend/src/CoworkArmy/CoworkArmy.csproj` | Add Npgsql, Anthropic SDK packages |
| `backend/src/CoworkArmy/Infrastructure/DependencyInjection.cs` | Switch SQLite→PostgreSQL, register LLM + budget services |
| `backend/src/CoworkArmy/Infrastructure/Persistence/CoworkDbContext.cs` | Add AgentState DbSet + mapping |
| `backend/src/CoworkArmy/Infrastructure/Services/CoreServices.cs` | Add HR Agent to seed data |
| `backend/src/CoworkArmy/API/Endpoints/OtherEndpoints.cs` | Add chat + budget endpoints |
| `backend/src/CoworkArmy/API/Program.cs` | Map new endpoints |
| `database/schema.sql` | Add agent_states, settings, llm_usage tables; ALTER agents table |

### Frontend — New Files

| File | Responsibility |
|------|---------------|
| `frontend/src/components/Scene3D/CoworkScene.tsx` | R3F Canvas wrapper + orchestration |
| `frontend/src/components/Scene3D/Environment.tsx` | Lights, fog, grid, floor |
| `frontend/src/components/Scene3D/Buildings/DepartmentBuilding.tsx` | Glass building component |
| `frontend/src/components/Scene3D/Buildings/CeoPlatform.tsx` | CEO throne + crown hologram |
| `frontend/src/components/Scene3D/Buildings/CargoHub.tsx` | Cargo hub rings + octahedron |
| `frontend/src/components/Scene3D/Characters/AgentCharacter.tsx` | Full agent character (body + desk + bubble) |
| `frontend/src/components/Scene3D/Characters/CharacterBody.tsx` | Body, arms, legs, head, hat |
| `frontend/src/components/Scene3D/Characters/StatusOrb.tsx` | Floating status orb |
| `frontend/src/components/Scene3D/Effects/BeamEffect.tsx` | Agent-to-agent light beam |
| `frontend/src/components/Scene3D/Effects/SelectionRing.tsx` | Selection ring on floor |
| `frontend/src/components/Scene3D/UI/SpeechBubble.tsx` | drei Html speech bubble |
| `frontend/src/components/Panels/ChatPanel.tsx` | Real agent conversation UI |
| `frontend/src/stores/useCoworkStore.ts` | Zustand global store |
| `frontend/src/hooks/useChat.ts` | Chat API hook |
| `frontend/tailwind.config.ts` | Tailwind configuration |
| `frontend/postcss.config.mjs` | PostCSS config for Tailwind |

### Frontend — Modified Files

| File | Change |
|------|--------|
| `frontend/package.json` | Add R3F, drei, zustand, @types/three; update three |
| `frontend/src/App.tsx` | Replace Scene3D with CoworkScene, add ChatPanel |
| `frontend/src/components/Sidebar/Sidebar.tsx` | Use Zustand store instead of props |
| `frontend/src/components/EventLog/EventLog.tsx` | Use Zustand store |
| `frontend/src/components/DetailPanel/DetailPanel.tsx` | Add "Chat" button → opens ChatPanel |
| `frontend/src/hooks/useSignalR.ts` | Wire to Zustand store |
| `frontend/src/services/api.ts` | Add chat + budget API functions |
| `frontend/src/types/index.ts` | Add ChatMessage, BudgetStatus types |

---

## Chunk 1: Backend — PostgreSQL Migration + LLM Provider

### Task 1: Docker Compose + PostgreSQL Setup

**Files:**
- Modify: `docker-compose.yml`
- Modify: `backend/src/CoworkArmy/CoworkArmy.csproj`

- [ ] **Step 1: Update docker-compose.yml with PostgreSQL**

```yaml
version: '3.8'

services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: cowork
      POSTGRES_USER: cowork
      POSTGRES_PASSWORD: cowork_dev
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  backend:
    build: ./backend
    ports:
      - "8888:8888"
    environment:
      - PORT=8888
      - ASPNETCORE_ENVIRONMENT=Development
      - ConnectionStrings__Default=Host=db;Database=cowork;Username=cowork;Password=cowork_dev
    depends_on:
      - db

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    depends_on:
      - backend

volumes:
  pgdata:
```

- [ ] **Step 2: Add Npgsql + Anthropic packages to .csproj**

Replace the `<ItemGroup>` in `CoworkArmy.csproj`:

```xml
<ItemGroup>
    <PackageReference Include="Microsoft.AspNetCore.SignalR" Version="1.1.0" />
    <PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="8.0.11" />
    <PackageReference Include="Microsoft.EntityFrameworkCore.Design" Version="8.0.11" />
</ItemGroup>
```

Note: Anthropic API is called via raw HttpClient — no SDK package needed.

- [ ] **Step 3: Switch DI from SQLite to PostgreSQL**

In `Infrastructure/DependencyInjection.cs`, replace:
```csharp
services.AddDbContext<CoworkDbContext>(o => o.UseSqlite(
    config.GetConnectionString("Default") ?? "Data Source=cowork.db"));
```

With:
```csharp
services.AddDbContext<CoworkDbContext>(o => o.UseNpgsql(
    config.GetConnectionString("Default")
    ?? "Host=localhost;Database=cowork;Username=cowork;Password=cowork_dev"));
```

Add the using at the top: `using Npgsql.EntityFrameworkCore.PostgreSQL;` — note: the `UseNpgsql` method is in the `Microsoft.EntityFrameworkCore` namespace when Npgsql package is installed.

- [ ] **Step 4: Verify PostgreSQL starts**

Run: `docker compose up db -d`
Expected: PostgreSQL container running on port 5432

- [ ] **Step 5: Commit**

```bash
git add docker-compose.yml backend/src/CoworkArmy/CoworkArmy.csproj backend/src/CoworkArmy/Infrastructure/DependencyInjection.cs
git commit -m "feat: switch from SQLite to PostgreSQL with Docker Compose"
```

---

### Task 2: ILlmProvider Interface

**Files:**
- Create: `backend/src/CoworkArmy/Application/Interfaces/ILlmProvider.cs`

- [ ] **Step 1: Create the LLM provider interface and records**

```csharp
namespace CoworkArmy.Application.Interfaces;

public interface ILlmProvider
{
    string Name { get; }
    Task<LlmResponse> SendAsync(LlmRequest request, CancellationToken ct = default);
    double EstimateCost(int inputTokens, int outputTokens, string model);
}

public record LlmMessage(string Role, string Content);

public record LlmRequest(
    string Model,
    string SystemPrompt,
    List<LlmMessage> Messages,
    int MaxTokens = 2048);

public record LlmResponse(
    string Content,
    int InputTokens,
    int OutputTokens,
    double CostUsd,
    string Model);
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/CoworkArmy/Application/Interfaces/ILlmProvider.cs
git commit -m "feat: add ILlmProvider interface with request/response records"
```

---

### Task 3: Anthropic Provider Implementation

**Files:**
- Create: `backend/src/CoworkArmy/Infrastructure/LLM/AnthropicProvider.cs`

- [ ] **Step 1: Implement Anthropic provider**

```csharp
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using CoworkArmy.Application.Interfaces;

namespace CoworkArmy.Infrastructure.LLM;

public class AnthropicProvider : ILlmProvider
{
    private readonly HttpClient _http;
    private readonly ILogger<AnthropicProvider> _log;

    public string Name => "anthropic";

    // Cost per 1M tokens (USD) — as of 2026
    private static readonly Dictionary<string, (double Input, double Output)> ModelCosts = new()
    {
        ["claude-sonnet-4-6"] = (3.00, 15.00),
        ["claude-haiku-4-5"] = (0.80, 4.00),
        ["claude-opus-4-6"] = (15.00, 75.00),
    };

    public AnthropicProvider(IConfiguration config, ILogger<AnthropicProvider> log)
    {
        _log = log;
        _http = new HttpClient { BaseAddress = new Uri("https://api.anthropic.com/") };
        var apiKey = config["ANTHROPIC_API_KEY"] ?? Environment.GetEnvironmentVariable("ANTHROPIC_API_KEY") ?? "";
        _http.DefaultRequestHeaders.Add("x-api-key", apiKey);
        _http.DefaultRequestHeaders.Add("anthropic-version", "2023-06-01");
    }

    public async Task<LlmResponse> SendAsync(LlmRequest request, CancellationToken ct = default)
    {
        var body = new
        {
            model = request.Model,
            max_tokens = request.MaxTokens,
            system = request.SystemPrompt,
            messages = request.Messages.Select(m => new { role = m.Role, content = m.Content }).ToArray()
        };

        var json = JsonSerializer.Serialize(body);
        var content = new StringContent(json, Encoding.UTF8, "application/json");

        _log.LogInformation("LLM request: model={Model}, messages={Count}", request.Model, request.Messages.Count);

        var response = await _http.PostAsync("v1/messages", content, ct);
        var responseBody = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            _log.LogError("Anthropic API error {Status}: {Body}", response.StatusCode, responseBody);
            throw new Exception($"Anthropic API error: {response.StatusCode}");
        }

        var result = JsonSerializer.Deserialize<AnthropicResponse>(responseBody);
        if (result == null) throw new Exception("Failed to parse Anthropic response");

        var outputText = result.Content?.FirstOrDefault()?.Text ?? "";
        var inputTokens = result.Usage?.InputTokens ?? 0;
        var outputTokens = result.Usage?.OutputTokens ?? 0;
        var cost = EstimateCost(inputTokens, outputTokens, request.Model);

        _log.LogInformation("LLM response: tokens={In}+{Out}, cost=${Cost:F4}", inputTokens, outputTokens, cost);

        return new LlmResponse(outputText, inputTokens, outputTokens, cost, request.Model);
    }

    public double EstimateCost(int inputTokens, int outputTokens, string model)
    {
        if (!ModelCosts.TryGetValue(model, out var costs)) costs = ModelCosts["claude-haiku-4-5"];
        return (inputTokens * costs.Input / 1_000_000.0) + (outputTokens * costs.Output / 1_000_000.0);
    }

    // Response DTOs
    private record AnthropicResponse
    {
        [JsonPropertyName("content")] public List<ContentBlock>? Content { get; init; }
        [JsonPropertyName("usage")] public UsageBlock? Usage { get; init; }
    }
    private record ContentBlock { [JsonPropertyName("text")] public string? Text { get; init; } }
    private record UsageBlock
    {
        [JsonPropertyName("input_tokens")] public int InputTokens { get; init; }
        [JsonPropertyName("output_tokens")] public int OutputTokens { get; init; }
    }
}
```

- [ ] **Step 2: Register in DI**

Add to `Infrastructure/DependencyInjection.cs` in the `AddInfrastructure` method, after the Services section:

```csharp
// LLM
services.AddSingleton<ILlmProvider, AnthropicProvider>();
```

Add using: `using CoworkArmy.Infrastructure.LLM;`

- [ ] **Step 3: Commit**

```bash
git add backend/src/CoworkArmy/Infrastructure/LLM/AnthropicProvider.cs backend/src/CoworkArmy/Infrastructure/DependencyInjection.cs
git commit -m "feat: add Anthropic LLM provider with cost tracking"
```

---

### Task 4: Budget Guard

**Files:**
- Create: `backend/src/CoworkArmy/Infrastructure/LLM/BudgetGuard.cs`

- [ ] **Step 1: Implement budget cap enforcement**

```csharp
using Microsoft.EntityFrameworkCore;
using CoworkArmy.Application.Interfaces;

namespace CoworkArmy.Infrastructure.LLM;

public interface IBudgetGuard
{
    Task<bool> CanSpendAsync(string agentId);
    Task RecordUsageAsync(string agentId, string provider, string model, int inputTokens, int outputTokens, double costUsd, string? taskId = null);
    Task<BudgetStatus> GetStatusAsync();
}

public record BudgetStatus(
    double GlobalTodayUsd,
    double GlobalCapUsd,
    Dictionary<string, double> DeptTodayUsd,
    double DeptCapUsd,
    Dictionary<string, double> AgentHourUsd,
    double AgentCapUsd);

public class BudgetGuard : IBudgetGuard
{
    private readonly IServiceProvider _sp;
    private readonly ILogger<BudgetGuard> _log;

    // Default caps — overridden by settings table
    private double _agentHourCap = 0.50;
    private double _deptDayCap = 5.00;
    private double _globalDayCap = 25.00;

    public BudgetGuard(IServiceProvider sp, ILogger<BudgetGuard> log)
    {
        _sp = sp; _log = log;
    }

    public async Task<bool> CanSpendAsync(string agentId)
    {
        using var scope = _sp.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CoworkArmy.Infrastructure.Persistence.CoworkDbContext>();

        var now = DateTime.UtcNow;
        var hourAgo = now.AddHours(-1);
        var todayStart = now.Date;

        // Check agent/hour — null-safe sum
        var agentHour = await db.LlmUsage
            .Where(u => u.AgentId == agentId && u.Timestamp >= hourAgo)
            .Select(u => (double?)u.CostUsd)
            .SumAsync() ?? 0;
        if (agentHour >= _agentHourCap)
        {
            _log.LogWarning("Budget exceeded: agent {AgentId} spent ${Cost:F2}/hr (cap ${Cap:F2})", agentId, agentHour, _agentHourCap);
            return false;
        }

        // Check global/day — null-safe sum
        var globalToday = await db.LlmUsage
            .Where(u => u.Timestamp >= todayStart)
            .Select(u => (double?)u.CostUsd)
            .SumAsync() ?? 0;
        if (globalToday >= _globalDayCap)
        {
            _log.LogWarning("Budget exceeded: global ${Cost:F2}/day (cap ${Cap:F2})", globalToday, _globalDayCap);
            return false;
        }

        return true;
    }

    public async Task RecordUsageAsync(string agentId, string provider, string model, int inputTokens, int outputTokens, double costUsd, string? taskId = null)
    {
        using var scope = _sp.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CoworkArmy.Infrastructure.Persistence.CoworkDbContext>();

        db.LlmUsage.Add(new CoworkArmy.Domain.LlmUsageEntry
        {
            AgentId = agentId,
            Provider = provider,
            Model = model,
            InputTokens = inputTokens,
            OutputTokens = outputTokens,
            CostUsd = costUsd,
            TaskId = taskId,
            Timestamp = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
    }

    public async Task<BudgetStatus> GetStatusAsync()
    {
        using var scope = _sp.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CoworkArmy.Infrastructure.Persistence.CoworkDbContext>();

        var now = DateTime.UtcNow;
        var todayStart = now.Date;
        var hourAgo = now.AddHours(-1);

        // Materialize to list first, then group in-memory (avoids EF grouped aggregate issues)
        var todayUsage = await db.LlmUsage
            .Where(u => u.Timestamp >= todayStart)
            .ToListAsync();

        var globalToday = todayUsage.Sum(u => u.CostUsd);
        var deptToday = todayUsage
            .GroupBy(u => u.AgentId)
            .ToDictionary(g => g.Key, g => g.Sum(u => u.CostUsd));

        var hourUsage = await db.LlmUsage
            .Where(u => u.Timestamp >= hourAgo)
            .ToListAsync();
        var agentHour = hourUsage
            .GroupBy(u => u.AgentId)
            .ToDictionary(g => g.Key, g => g.Sum(u => u.CostUsd));

        return new BudgetStatus(globalToday, _globalDayCap, deptToday, _deptDayCap, agentHour, _agentHourCap);
    }
}
```

- [ ] **Step 2: Create LlmUsageEntry domain entity**

Create `backend/src/CoworkArmy/Domain/LlmUsageEntry.cs`:

```csharp
namespace CoworkArmy.Domain;

public class LlmUsageEntry
{
    public int Id { get; set; }
    public string AgentId { get; set; } = "";
    public string Provider { get; set; } = "";
    public string Model { get; set; } = "";
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
    public double CostUsd { get; set; }
    public string? TaskId { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
```

- [ ] **Step 3: Add LlmUsage DbSet to CoworkDbContext**

Add to `Infrastructure/Persistence/CoworkDbContext.cs`:

```csharp
public DbSet<LlmUsageEntry> LlmUsage => Set<LlmUsageEntry>();
```

Add to `OnModelCreating`:

```csharp
b.Entity<LlmUsageEntry>(e =>
{
    e.ToTable("llm_usage");
    e.HasKey(u => u.Id);
    e.Property(u => u.Id).ValueGeneratedOnAdd();
    e.HasIndex(u => u.AgentId);
    e.HasIndex(u => u.Timestamp);
});
```

Add using: `using CoworkArmy.Domain;`

- [ ] **Step 4: Register BudgetGuard in DI**

Add to `DependencyInjection.cs`:

```csharp
services.AddSingleton<IBudgetGuard, BudgetGuard>();
```

Add using: `using CoworkArmy.Infrastructure.LLM;`

- [ ] **Step 5: Commit**

```bash
git add backend/src/CoworkArmy/Domain/LlmUsageEntry.cs backend/src/CoworkArmy/Infrastructure/LLM/BudgetGuard.cs backend/src/CoworkArmy/Infrastructure/Persistence/CoworkDbContext.cs backend/src/CoworkArmy/Infrastructure/DependencyInjection.cs
git commit -m "feat: add budget guard with per-agent/dept/global caps and LLM usage tracking"
```

---

### Task 5: Agent State Persistence

**Files:**
- Create: `backend/src/CoworkArmy/Domain/Agents/AgentState.cs`
- Modify: `backend/src/CoworkArmy/Infrastructure/Persistence/CoworkDbContext.cs`
- Modify: `backend/src/CoworkArmy/Infrastructure/DependencyInjection.cs`

- [ ] **Step 1: Create AgentState entity**

```csharp
namespace CoworkArmy.Domain.Agents;

public class AgentState
{
    public string AgentId { get; set; } = "";
    public string Status { get; set; } = "idle";
    public string? CurrentTaskId { get; set; }
    public string ContextSummary { get; set; } = "";
    public string LastMessages { get; set; } = "[]"; // JSON
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
```

- [ ] **Step 2: Add DbSet + mapping to CoworkDbContext**

Add to DbSet section:
```csharp
public DbSet<AgentState> AgentStates => Set<AgentState>();
```

Add to `OnModelCreating`:
```csharp
b.Entity<AgentState>(e =>
{
    e.ToTable("agent_states");
    e.HasKey(s => s.AgentId);
});
```

- [ ] **Step 3: Update SeedDatabaseAsync to create agent states**

In `DependencyInjection.cs`, add after the agent seeding loop:

```csharp
// Seed agent states
foreach (var a in AgentRegistrySeeder.BaseAgents)
{
    if (!await db.AgentStates.AnyAsync(s => s.AgentId == a.Id))
        db.AgentStates.Add(new AgentState { AgentId = a.Id });
}
await db.SaveChangesAsync();

// Mark any running tasks as failed (server restart recovery)
var runningTasks = await db.Tasks.Where(t => t.Status == Domain.Tasks.TaskStatus.Running).ToListAsync();
foreach (var task in runningTasks) task.Fail("server_restart");
await db.SaveChangesAsync();
```

Add using: `using CoworkArmy.Domain.Agents;`

- [ ] **Step 4: Commit**

```bash
git add backend/src/CoworkArmy/Domain/Agents/AgentState.cs backend/src/CoworkArmy/Infrastructure/Persistence/CoworkDbContext.cs backend/src/CoworkArmy/Infrastructure/DependencyInjection.cs
git commit -m "feat: add agent state persistence with restart recovery"
```

---

### Task 6: Chat Endpoint (CEO talks via LLM)

**Files:**
- Create: `backend/src/CoworkArmy/Application/Chat/ChatHandler.cs`
- Modify: `backend/src/CoworkArmy/API/Endpoints/OtherEndpoints.cs`

- [ ] **Step 1: Create ChatHandler**

```csharp
using CoworkArmy.Application.Interfaces;
using CoworkArmy.Domain.Agents;
using CoworkArmy.Domain.Events;
using CoworkArmy.Infrastructure.LLM;

namespace CoworkArmy.Application.Chat;

public record ChatCommand(string AgentId, string Message);
public record ChatResponse(string Response, int Tokens, double Cost);

public class ChatHandler
{
    private readonly IAgentRepository _agents;
    private readonly ILlmProvider _llm;
    private readonly IBudgetGuard _budget;
    private readonly IRealtimeNotifier _notifier;
    private readonly IEventRepository _events;

    public ChatHandler(IAgentRepository agents, ILlmProvider llm, IBudgetGuard budget,
        IRealtimeNotifier notifier, IEventRepository events)
    {
        _agents = agents; _llm = llm; _budget = budget;
        _notifier = notifier; _events = events;
    }

    public async Task<ChatResponse> HandleAsync(ChatCommand cmd)
    {
        var agent = await _agents.GetByIdAsync(cmd.AgentId)
            ?? throw new CoworkArmy.Domain.Common.DomainException($"Agent not found: {cmd.AgentId}");

        // Budget check
        if (!await _budget.CanSpendAsync(cmd.AgentId))
            throw new CoworkArmy.Domain.Common.DomainException("Budget cap exceeded for this agent");

        // Determine model based on tier
        var model = agent.Tier switch
        {
            AgentTier.CEO => "claude-sonnet-4-6",
            AgentTier.DIR => "claude-sonnet-4-6",
            _ => "claude-haiku-4-5"
        };

        // Send to LLM
        var request = new LlmRequest(
            Model: model,
            SystemPrompt: agent.SystemPrompt,
            Messages: new List<LlmMessage> { new("user", cmd.Message) },
            MaxTokens: 1024
        );

        await _notifier.SendStatusChangeAsync(cmd.AgentId, "thinking");
        await _notifier.SendEventAsync("work", cmd.AgentId, $"{agent.Icon} düşünüyor...");

        var response = await _llm.SendAsync(request);

        // Record cost
        await _budget.RecordUsageAsync(cmd.AgentId, _llm.Name, model,
            response.InputTokens, response.OutputTokens, response.CostUsd);

        // Log event
        await _events.AddAsync(new AgentEvent
        {
            Type = "response",
            AgentId = cmd.AgentId,
            Message = $"{agent.Icon}: {response.Content[..Math.Min(80, response.Content.Length)]}"
        });

        // Push conversation to frontend
        await _notifier.SendConversationAsync(cmd.AgentId, agent.Icon, "user", response.Content);
        await _notifier.SendStatusChangeAsync(cmd.AgentId, "idle");

        return new ChatResponse(response.Content, response.InputTokens + response.OutputTokens, response.CostUsd);
    }
}
```

- [ ] **Step 2: Add chat + budget endpoints**

Add to `OtherEndpoints.cs` at the end of the file, before the closing `}` of the namespace:

```csharp
// ═══ CHAT ═══
public static class ChatEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapPost("/api/chat/{agentId}", async (string agentId, ChatMessageDto dto,
            CoworkArmy.Application.Chat.ChatHandler handler) =>
        {
            var result = await handler.HandleAsync(new CoworkArmy.Application.Chat.ChatCommand(agentId, dto.Message));
            return Results.Ok(new { response = result.Response, tokens = result.Tokens, cost = result.Cost });
        }).WithTags("Chat");
    }
}

public record ChatMessageDto(string Message);

// ═══ BUDGET ═══
public static class BudgetEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/budget/status", async (CoworkArmy.Infrastructure.LLM.IBudgetGuard budget) =>
            Results.Ok(await budget.GetStatusAsync())).WithTags("Budget");
    }
}
```

- [ ] **Step 3: Register ChatHandler in DI and map endpoints**

In `DependencyInjection.cs`, add:
```csharp
services.AddScoped<CoworkArmy.Application.Chat.ChatHandler>();
```

In `Program.cs`, add before `app.MapHub`:
```csharp
ChatEndpoints.Map(app);
BudgetEndpoints.Map(app);
```

Add using in Program.cs: `using CoworkArmy.API.Endpoints;` (already exists)

- [ ] **Step 4: Commit**

```bash
git add backend/src/CoworkArmy/Application/Chat/ChatHandler.cs backend/src/CoworkArmy/API/Endpoints/OtherEndpoints.cs backend/src/CoworkArmy/Infrastructure/DependencyInjection.cs backend/src/CoworkArmy/API/Program.cs
git commit -m "feat: add chat endpoint — CEO talks via Anthropic LLM with budget enforcement"
```

---

### Task 7: Update database/schema.sql

**Files:**
- Modify: `database/schema.sql`

- [ ] **Step 1: Add new tables and columns to schema.sql**

**IMPORTANT: The entire schema.sql must be converted to PostgreSQL syntax first.** Before appending, replace all SQLite-isms in the existing file:

- `INTEGER PRIMARY KEY AUTOINCREMENT` → `SERIAL PRIMARY KEY`
- `datetime('now')` → `NOW()`
- `INSERT OR IGNORE` → `INSERT ... ON CONFLICT DO NOTHING`
- `INTEGER NOT NULL DEFAULT 1` (booleans) → `BOOLEAN NOT NULL DEFAULT TRUE`

Then append after the existing `INSERT INTO settings` block:

```sql
-- ┌─────────────────────────────────────────────────────┐
-- │  AGENT_STATES — Agent state persistence             │
-- └─────────────────────────────────────────────────────┘
CREATE TABLE IF NOT EXISTS agent_states (
    agent_id        TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE CASCADE,
    status          TEXT NOT NULL DEFAULT 'idle',
    current_task_id TEXT,
    context_summary TEXT NOT NULL DEFAULT '',
    last_messages   JSONB NOT NULL DEFAULT '[]',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ┌─────────────────────────────────────────────────────┐
-- │  LLM_USAGE — Token & cost tracking                  │
-- └─────────────────────────────────────────────────────┘
CREATE TABLE IF NOT EXISTS llm_usage (
    id              SERIAL PRIMARY KEY,
    agent_id        TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    provider        TEXT NOT NULL,
    model           TEXT NOT NULL,
    input_tokens    INTEGER NOT NULL,
    output_tokens   INTEGER NOT NULL,
    cost_usd        REAL NOT NULL,
    task_id         TEXT,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_agent ON llm_usage(agent_id);
CREATE INDEX IF NOT EXISTS idx_usage_timestamp ON llm_usage(timestamp);

-- Budget cap settings (PostgreSQL upsert syntax)
INSERT INTO settings (key, value) VALUES
('budget_cap_agent_hour_usd', '0.50'),
('budget_cap_dept_day_usd', '5.00'),
('budget_cap_global_day_usd', '25.00')
ON CONFLICT (key) DO NOTHING;
```

Add HR Agent to the seed data INSERT (add before the closing `;` of the agents INSERT). Also convert the INSERT to use `ON CONFLICT (id) DO NOTHING` instead of `INSERT OR IGNORE`:

```sql
('hr-agent',    'HR Agent',         '🧑‍💼', 'DIR', '#10b981', 'hr',      'İnsan kaynakları — agent lifecycle yönetimi', '["hiring","performance","cost_analysis"]', 'Agent performansını izle, gerektiğinde yeni agent oluştur veya retire et.', 1),
```

- [ ] **Step 2: Commit**

```bash
git add database/schema.sql
git commit -m "feat: update schema.sql with agent_states, llm_usage tables and HR Agent seed"
```

---

### Task 8: Add HR Agent to Seeder

**Files:**
- Modify: `backend/src/CoworkArmy/Infrastructure/Services/CoreServices.cs`

- [ ] **Step 1: Add HR Agent to BaseAgents array**

Add after the `("ceo", ...)` entry in `AgentRegistrySeeder.BaseAgents`:

```csharp
("hr-agent",    "HR Agent",         "🧑‍💼", AgentTier.DIR, "#10b981", "hr",      "İnsan kaynakları", "[\"hiring\",\"performance\",\"cost_analysis\"]", "Agent performansını izle."),
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/CoworkArmy/Infrastructure/Services/CoreServices.cs
git commit -m "feat: add HR Agent to seed data (16th base agent)"
```

---

## Chunk 2: Frontend — R3F Migration + Zustand + ChatPanel

### Task 9: Frontend Dependencies + Config

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/tailwind.config.ts`
- Create: `frontend/postcss.config.mjs`

- [ ] **Step 1: Update package.json**

Note: Keep three.js at 0.128 to avoid breaking the existing Scene3D. R3F requires three >=0.137, so the R3F migration in Task 15 will bump the version alongside component rewrite.

```json
{
  "name": "cowork-army-frontend",
  "version": "1.0.0",
  "type": "module",
  "scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview" },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "three": "^0.170.0",
    "@react-three/fiber": "^8.17.0",
    "@react-three/drei": "^9.117.0",
    "@microsoft/signalr": "^8.0.0",
    "zustand": "^5.0.0"
  },
  "devDependencies": {
    "vite": "^6.0.0",
    "@vitejs/plugin-react": "^4.0.0",
    "typescript": "^5.0.0",
    "@types/three": "^0.170.0",
    "tailwindcss": "^4.0.0"
  }
}
```

- [ ] **Step 2: Tailwind v4 uses CSS-first config — no tailwind.config.ts needed**

The existing `frontend/src/styles/globals.css` already has `@import "tailwindcss";` which is correct for v4. To add custom fonts, update `globals.css`:

```css
@import "tailwindcss";

@theme {
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
  --font-sans: 'Inter', system-ui, sans-serif;
}

::-webkit-scrollbar { width: 3px; }
::-webkit-scrollbar-thumb { background: #374151; border-radius: 2px; }

body {
  font-family: var(--font-sans);
  background: #060710;
  color: #f9fafb;
}
```

No `tailwind.config.ts` or `postcss.config.mjs` needed — Tailwind v4 auto-detects via the CSS import. Remove `autoprefixer` and `postcss` from devDependencies as they're bundled with Tailwind v4.

- [ ] **Step 4: Install dependencies**

Run: `cd frontend && npm install`
Expected: node_modules created, no errors

- [ ] **Step 5: Commit**

```bash
git add frontend/package.json frontend/tailwind.config.ts frontend/postcss.config.mjs
git commit -m "feat: add R3F, drei, zustand, tailwind config to frontend"
```

---

### Task 10: Zustand Store

**Files:**
- Create: `frontend/src/stores/useCoworkStore.ts`

- [ ] **Step 1: Create the global store**

```typescript
import { create } from 'zustand';
import type { Agent } from '../types';

interface LogEntry {
  icon: string;
  message: string;
  time: string;
}

interface CoworkState {
  // Data
  agents: Agent[];
  statuses: Record<string, string>;
  eventLog: LogEntry[];
  selectedId: string | null;

  // Actions
  setAgents: (agents: Agent[]) => void;
  updateStatus: (agentId: string, status: string) => void;
  setStatuses: (statuses: Record<string, string>) => void;
  addLog: (icon: string, message: string) => void;
  setSelectedId: (id: string | null) => void;

  // Computed
  activeCount: () => number;
  idleCount: () => number;
}

export const useCoworkStore = create<CoworkState>((set, get) => ({
  agents: [],
  statuses: {},
  eventLog: [],
  selectedId: null,

  setAgents: (agents) => set({ agents }),

  updateStatus: (agentId, status) =>
    set((state) => ({ statuses: { ...state.statuses, [agentId]: status } })),

  setStatuses: (statuses) => set({ statuses }),

  addLog: (icon, message) =>
    set((state) => ({
      eventLog: [
        { icon, message, time: new Date().toLocaleTimeString('tr-TR') },
        ...state.eventLog.slice(0, 79),
      ],
    })),

  setSelectedId: (id) => set({ selectedId: id }),

  activeCount: () => Object.values(get().statuses).filter((s) => s !== 'idle').length,
  idleCount: () => get().agents.length - get().activeCount(),
}));
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/stores/useCoworkStore.ts
git commit -m "feat: add Zustand global store for agents, statuses, events"
```

---

### Task 11: Update types + API client

**Files:**
- Modify: `frontend/src/types/index.ts`
- Modify: `frontend/src/services/api.ts`

- [ ] **Step 1: Add new types**

Append to `types/index.ts`:

```typescript
// Chat
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  tokens?: number;
  cost?: number;
}

export interface ChatResponse {
  response: string;
  tokens: number;
  cost: number;
}

// Budget
export interface BudgetStatus {
  globalTodayUsd: number;
  globalCapUsd: number;
  deptTodayUsd: Record<string, number>;
  deptCapUsd: number;
  agentHourUsd: Record<string, number>;
  agentCapUsd: number;
}
```

- [ ] **Step 2: Add chat + budget API functions**

Append to `services/api.ts`:

```typescript
// ═══ Chat ═══
export const sendChat = (agentId: string, message: string) =>
  post<{ response: string; tokens: number; cost: number }>(`/api/chat/${agentId}`, { message });

// ═══ Budget ═══
export const getBudgetStatus = () => get<import('../types').BudgetStatus>('/api/budget/status');
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/index.ts frontend/src/services/api.ts
git commit -m "feat: add chat and budget types + API functions"
```

---

### Task 12: ChatPanel Component

**Files:**
- Create: `frontend/src/components/Panels/ChatPanel.tsx`
- Create: `frontend/src/hooks/useChat.ts`

- [ ] **Step 1: Create useChat hook**

```typescript
import { useState, useCallback } from 'react';
import type { ChatMessage } from '../types';
import { sendChat } from '../services/api';

export function useChat(agentId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  const send = useCallback(async (text: string) => {
    const userMsg: ChatMessage = { role: 'user', content: text, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await sendChat(agentId, text);
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: res.response,
        timestamp: new Date().toISOString(),
        tokens: res.tokens,
        cost: res.cost,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        role: 'assistant',
        content: `Hata: ${err instanceof Error ? err.message : 'Bilinmeyen hata'}`,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  const clear = useCallback(() => setMessages([]), []);

  return { messages, loading, send, clear };
}
```

- [ ] **Step 2: Create ChatPanel component**

```tsx
import { useState, useRef, useEffect } from 'react';
import type { Agent } from '../../types';
import { useChat } from '../../hooks/useChat';

interface Props {
  agent: Agent;
  onClose: () => void;
}

export function ChatPanel({ agent, onClose }: Props) {
  const { messages, loading, send } = useChat(agent.id);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || loading) return;
    send(input.trim());
    setInput('');
  };

  return (
    <div className="absolute top-3 right-[232px] w-[320px] h-[400px] bg-[#0b0c14ee] border border-[#1a1f30] rounded-xl backdrop-blur-xl z-20 flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 p-3 border-b border-gray-800">
        <span className="text-lg">{agent.icon}</span>
        <div className="flex-1">
          <div className="text-xs font-bold" style={{ color: agent.color }}>{agent.name}</div>
          <div className="text-[8px] text-gray-500">{agent.tier} • {agent.department}</div>
        </div>
        <button onClick={onClose} className="text-gray-500 hover:text-white text-sm px-1">✕</button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
        {messages.length === 0 && (
          <div className="text-[10px] text-gray-600 font-mono text-center mt-8">
            {agent.icon} {agent.name} ile sohbet başlat...
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-lg px-2.5 py-1.5 text-[10px] leading-relaxed ${
              msg.role === 'user'
                ? 'bg-blue-500/20 text-blue-200 border border-blue-500/30'
                : 'bg-gray-800/60 text-gray-300 border border-gray-700/50'
            }`}>
              {msg.content}
              {msg.tokens && (
                <div className="text-[7px] text-gray-500 mt-1">
                  {msg.tokens} tokens • ${msg.cost?.toFixed(4)}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-800/60 border border-gray-700/50 rounded-lg px-2.5 py-1.5 text-[10px] text-gray-400 animate-pulse">
              {agent.icon} düşünüyor...
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-2 border-t border-gray-800">
        <div className="flex gap-1.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Mesaj yaz..."
            disabled={loading}
            className="flex-1 bg-[#0a0d16] border border-gray-800 rounded-md px-2.5 py-1.5 text-[10px] text-white outline-none focus:border-gray-600 disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="px-3 py-1.5 font-mono font-semibold text-[10px] rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-30"
          >
            ▶
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/hooks/useChat.ts frontend/src/components/Panels/ChatPanel.tsx
git commit -m "feat: add ChatPanel component for real agent conversation via LLM"
```

---

### Task 13: Wire R3F Scene into App

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/DetailPanel/DetailPanel.tsx`

- [ ] **Step 1: Update App.tsx to use Zustand + ChatPanel**

```tsx
import { useState, useEffect } from 'react';
import { useCoworkStore } from './stores/useCoworkStore';
import { useSignalR } from './hooks/useSignalR';
import { getAgents, getAllStatuses } from './services/api';
import { Sidebar } from './components/Sidebar/Sidebar';
import { EventLog } from './components/EventLog/EventLog';
import { DetailPanel } from './components/DetailPanel/DetailPanel';
import { ChatPanel } from './components/Panels/ChatPanel';
import { Scene3D } from './components/Scene3D/Scene3D';

export default function App() {
  const store = useCoworkStore();
  const [chatAgentId, setChatAgentId] = useState<string | null>(null);

  // Load agents on mount
  useEffect(() => {
    Promise.all([getAgents(), getAllStatuses()])
      .then(([agents, statusMap]) => {
        store.setAgents(agents);
        const stMap: Record<string, string> = {};
        Object.entries(statusMap).forEach(([id, st]) => {
          stMap[id] = (st as { status: string }).status;
        });
        store.setStatuses(stMap);
      })
      .catch(console.error);
  }, []);

  // SignalR
  useSignalR({
    onStatusChange: (ev) => store.updateStatus(ev.agentId, ev.status),
    onAgentEvent: (ev) => store.addLog('📡', `${ev.agentId}: ${ev.message}`),
    onCommand: (ev) => store.addLog('👑', `${ev.fromId}→${ev.toId}: ${ev.message}`),
    onConversation: (ev) => store.addLog('🗣️', `${ev.fromIcon} ${ev.message}`),
  });

  const selectedAgent = store.agents.find((a) => a.id === store.selectedId) || null;
  const chatAgent = store.agents.find((a) => a.id === chatAgentId) || null;

  return (
    <div className="flex h-screen bg-[#060710] text-gray-50 overflow-hidden">
      <Sidebar
        agents={store.agents}
        statuses={store.statuses}
        selectedId={store.selectedId}
        onSelect={store.setSelectedId}
        activeCount={store.activeCount()}
      />

      <div className="flex-1 relative">
        <Scene3D
          selectedId={store.selectedId}
          onSelect={store.setSelectedId}
          statuses={store.statuses}
          onStatusChange={store.updateStatus}
          onLog={store.addLog}
        />

        {selectedAgent && (
          <DetailPanel
            agent={selectedAgent}
            status={store.statuses[selectedAgent.id] || 'idle'}
            onClose={() => store.setSelectedId(null)}
            onChat={() => setChatAgentId(selectedAgent.id)}
          />
        )}

        {chatAgent && (
          <ChatPanel
            agent={chatAgent}
            onClose={() => setChatAgentId(null)}
          />
        )}
      </div>

      <EventLog entries={store.eventLog} />
    </div>
  );
}
```

- [ ] **Step 2: Add Chat button to DetailPanel**

In `DetailPanel.tsx`, add `onChat` to the Props interface:

```typescript
interface Props {
  agent: Agent;
  status: string;
  onClose: () => void;
  onChat: () => void;
}
```

Update the function signature:
```typescript
export function DetailPanel({ agent, status, onClose, onChat }: Props) {
```

Add a Chat button after the existing controls div (after the `⏹ Durdur` button's closing `</div>`):

```tsx
      {/* Chat */}
      <button
        onClick={onChat}
        className="w-full font-mono font-semibold text-[9px] px-2.5 py-1.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20 mb-2.5"
      >
        💬 Sohbet Et
      </button>
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/App.tsx frontend/src/components/DetailPanel/DetailPanel.tsx
git commit -m "feat: wire ChatPanel into App, add Chat button to DetailPanel"
```

---

### Task 14: Update SignalR Hook to Wire into Zustand

**Files:**
- Modify: `frontend/src/hooks/useSignalR.ts`

- [ ] **Step 1: Update useSignalR to support BudgetWarning event**

Add to the `SignalRCallbacks` interface in `useSignalR.ts`:

```typescript
onBudgetWarning?: (ev: { level: string; current: number; cap: number }) => void;
```

Add after the existing `conn.on('Conversation', ...)` line:

```typescript
conn.on('BudgetWarning', (ev) => cbRef.current.onBudgetWarning?.(ev));
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/hooks/useSignalR.ts
git commit -m "feat: add BudgetWarning event support to SignalR hook"
```

---

## Chunk 3: Frontend — R3F Migration

### Task 15: R3F Core — CoworkScene + Environment

**Files:**
- Create: `frontend/src/components/Scene3D/CoworkScene.tsx`
- Create: `frontend/src/components/Scene3D/Environment.tsx`
- Remove old: `frontend/src/components/Scene3D/Scene3D.tsx` (replaced)
- Remove old: `frontend/src/components/Scene3D/scene-data.ts` (data moves into R3F components)

Note: This task bumps `three` to `^0.170.0` and `@types/three` to match. The old raw Three.js Scene3D.tsx is fully replaced.

- [ ] **Step 1: Create Environment component (lights, fog, floor, grid)**

```tsx
// frontend/src/components/Scene3D/Environment.tsx
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';

export function Environment() {
  const { scene } = useThree();

  useEffect(() => {
    scene.fog = new THREE.FogExp2(0x060710, 0.005);
  }, [scene]);

  return (
    <>
      {/* Lights */}
      <ambientLight intensity={0.3} />
      <directionalLight
        position={[15, 22, 15]}
        intensity={0.45}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color={0x0d0f18} roughness={0.85} />
      </mesh>

      {/* Grid */}
      <gridHelper args={[80, 80, 0x151a2a, 0x0e1220]} position={[0, 0.005, 0]} />

      {/* Pathways (CEO to departments) */}
      {[[-6, -11], [6, -11], [-6, -3], [6, -3]].map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.02, pz]}>
          <boxGeometry args={[0.08, 0.02, 8]} />
          <meshStandardMaterial
            color={0xfbbf24}
            transparent
            opacity={0.04}
            emissive={new THREE.Color(0xfbbf24)}
            emissiveIntensity={0.1}
          />
        </mesh>
      ))}
    </>
  );
}
```

- [ ] **Step 2: Create CoworkScene canvas wrapper**

```tsx
// frontend/src/components/Scene3D/CoworkScene.tsx
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Environment } from './Environment';

interface Props {
  children?: React.ReactNode;
}

export function CoworkScene({ children }: Props) {
  return (
    <div className="absolute inset-0">
      <Canvas
        camera={{ position: [25, 20, 28], fov: 45, near: 0.1, far: 200 }}
        gl={{ antialias: true }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x060710);
          gl.shadowMap.enabled = true;
        }}
      >
        <Environment />
        {children}
        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          minDistance={5}
          maxDistance={60}
          maxPolarAngle={Math.PI / 2.2}
        />
      </Canvas>

      {/* Status overlays */}
      <div className="absolute top-2.5 left-2.5 bg-[#0a0b14cc] backdrop-blur-sm border border-gray-800 rounded-md font-mono text-[9px] text-gray-400 px-2.5 py-1.5 flex items-center gap-1.5 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
        LIVE
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/Scene3D/CoworkScene.tsx frontend/src/components/Scene3D/Environment.tsx
git commit -m "feat: add R3F CoworkScene + Environment components"
```

---

### Task 16: R3F Buildings — DepartmentBuilding, CeoPlatform, CargoHub

**Files:**
- Create: `frontend/src/components/Scene3D/Buildings/DepartmentBuilding.tsx`
- Create: `frontend/src/components/Scene3D/Buildings/CeoPlatform.tsx`
- Create: `frontend/src/components/Scene3D/Buildings/CargoHub.tsx`

- [ ] **Step 1: Create DepartmentBuilding**

This is a declarative R3F port of the `mkBldg` function from the standalone HTML. Each building is positioned by props and sized by agent count.

```tsx
// frontend/src/components/Scene3D/Buildings/DepartmentBuilding.tsx
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  position: [number, number, number];
  size: [number, number, number]; // width, depth, height
  color: number;
}

export function DepartmentBuilding({ position, size, color }: Props) {
  const [bw, bd, bh] = size;
  const col = new THREE.Color(color);

  return (
    <group position={position}>
      {/* Base platform */}
      <mesh position={[0, 0.075, 0]}>
        <boxGeometry args={[bw + 1, 0.15, bd + 1]} />
        <meshStandardMaterial color={0x1a1f33} roughness={0.8} />
      </mesh>

      {/* Glass walls — front, back */}
      {[bd / 2, -bd / 2].map((z, i) => (
        <mesh key={`fb-${i}`} position={[0, bh / 2 + 0.15, z]}>
          <planeGeometry args={[bw, bh]} />
          <meshPhysicalMaterial
            color={0x0a1628} emissive={col} emissiveIntensity={0.03}
            roughness={0.05} metalness={0.9} transparent opacity={0.1} side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Glass walls — left, right */}
      {[-bw / 2, bw / 2].map((x, i) => (
        <mesh key={`lr-${i}`} position={[x, bh / 2 + 0.15, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[bd, bh]} />
          <meshPhysicalMaterial
            color={0x0a1628} emissive={col} emissiveIntensity={0.03}
            roughness={0.05} metalness={0.9} transparent opacity={0.1} side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Corner pillars */}
      {[[-bw / 2, bd / 2], [bw / 2, bd / 2], [-bw / 2, -bd / 2], [bw / 2, -bd / 2]].map(([px, pz], i) => (
        <mesh key={`p-${i}`} position={[px, bh / 2 + 0.15, pz]}>
          <boxGeometry args={[0.1, bh + 0.3, 0.1]} />
          <meshStandardMaterial color={0x374151} metalness={0.8} />
        </mesh>
      ))}

      {/* Floor plates + lights per floor */}
      {Array.from({ length: Math.floor(bh / 1.2) }).map((_, f) => (
        <group key={`floor-${f}`}>
          <mesh position={[0, 0.15 + f * 1.2, 0]}>
            <boxGeometry args={[bw - 0.2, 0.04, bd - 0.2]} />
            <meshStandardMaterial color={0x1a2744} roughness={0.7} transparent opacity={0.35} />
          </mesh>
          <pointLight color={color} intensity={0.3} distance={bw * 0.8} position={[0, 0.15 + f * 1.2 + 0.8, 0]} />
        </group>
      ))}

      {/* Roof */}
      <mesh position={[0, bh + 0.2, 0]}>
        <boxGeometry args={[bw + 0.3, 0.15, bd + 0.3]} />
        <meshStandardMaterial color={0x1e293b} roughness={0.7} />
      </mesh>

      {/* Edge accent strips */}
      {[-1, 1].map(s => (
        <mesh key={`acc-${s}`} position={[s * (bw / 2), bh / 2 + 0.15, bd / 2]}>
          <boxGeometry args={[0.05, bh * 0.8, 0.15]} />
          <meshStandardMaterial color={color} emissive={col} emissiveIntensity={0.7} />
        </mesh>
      ))}

      {/* Top light + beacon */}
      <pointLight color={color} intensity={0.5} distance={10} position={[0, bh + 1, 0]} />
      <mesh position={[0, bh + 0.5, 0]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshBasicMaterial color={color} />
      </mesh>

      {/* Sign */}
      <mesh position={[0, bh + 0.55, bd / 2 + 0.04]}>
        <boxGeometry args={[bw * 0.45, 0.25, 0.05]} />
        <meshStandardMaterial color={color} emissive={col} emissiveIntensity={0.5} metalness={0.7} />
      </mesh>
    </group>
  );
}
```

- [ ] **Step 2: Create CeoPlatform**

```tsx
// frontend/src/components/Scene3D/Buildings/CeoPlatform.tsx
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function CeoPlatform() {
  const holoRef = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    holoRef.current.rotation.y = t * 0.8;
    holoRef.current.position.y = 3.2 + Math.sin(t) * 0.15;
  });

  return (
    <group position={[0, 0, -14]}>
      {/* Base */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[2.5, 2.8, 0.2, 6]} />
        <meshStandardMaterial color={0x1a1a2e} roughness={0.7} metalness={0.4} />
      </mesh>
      {/* Inner ring */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.08, 6]} />
        <meshStandardMaterial color={0xfbbf24} emissive={new THREE.Color(0xfbbf24)} emissiveIntensity={0.1} transparent opacity={0.15} />
      </mesh>
      {/* Throne back */}
      <mesh position={[0, 0.95, -0.6]}>
        <boxGeometry args={[0.8, 1.5, 0.1]} />
        <meshStandardMaterial color={0x1a1a2e} metalness={0.5} />
      </mesh>
      {/* Throne seat */}
      <mesh position={[0, 0.23, -0.35]}>
        <boxGeometry args={[0.9, 0.06, 0.6]} />
        <meshStandardMaterial color={0x1a1a2e} metalness={0.5} />
      </mesh>
      {/* Light */}
      <pointLight color={0xfbbf24} intensity={0.8} distance={8} position={[0, 3, 0]} />
      {/* Crown hologram */}
      <mesh ref={holoRef} position={[0, 3.2, 0]}>
        <octahedronGeometry args={[0.3, 0]} />
        <meshStandardMaterial color={0xfbbf24} emissive={new THREE.Color(0xfbbf24)} emissiveIntensity={0.8} wireframe />
      </mesh>
    </group>
  );
}
```

- [ ] **Step 3: Create CargoHub**

```tsx
// frontend/src/components/Scene3D/Buildings/CargoHub.tsx
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function CargoHub() {
  const octRef = useRef<THREE.Mesh>(null!);
  const ring1Ref = useRef<THREE.Mesh>(null!);
  const ring2Ref = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    octRef.current.rotation.y = t * 0.6;
    ring1Ref.current.rotation.y = t * 0.4;
    ring2Ref.current.rotation.y = -t * 0.25;
  });

  return (
    <group>
      <mesh position={[0, 0.075, 0]}>
        <cylinderGeometry args={[3.5, 3.8, 0.15, 8]} />
        <meshStandardMaterial color={0x1a1a2e} roughness={0.7} metalness={0.3} />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.3, 0.35, 3, 8]} />
        <meshStandardMaterial color={0x1e293b} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh ref={octRef} position={[0, 3, 0]}>
        <octahedronGeometry args={[0.25, 0]} />
        <meshStandardMaterial color={0xf59e0b} emissive={new THREE.Color(0xf59e0b)} emissiveIntensity={0.8} wireframe />
      </mesh>
      <pointLight color={0xf59e0b} intensity={1.2} distance={10} position={[0, 3, 0]} />
      <mesh ref={ring1Ref} position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3, 0.03, 8, 48]} />
        <meshBasicMaterial color={0xf59e0b} transparent opacity={0.35} />
      </mesh>
      <mesh ref={ring2Ref} position={[0, 1.5, 0]} rotation={[Math.PI / 3, 0, Math.PI / 4]}>
        <torusGeometry args={[2.5, 0.02, 8, 48]} />
        <meshBasicMaterial color={0xfbbf24} transparent opacity={0.2} />
      </mesh>
    </group>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/Scene3D/Buildings/
git commit -m "feat: add R3F building components — DepartmentBuilding, CeoPlatform, CargoHub"
```

---

### Task 17: R3F AgentCharacter (Dynamic from API)

**Files:**
- Create: `frontend/src/components/Scene3D/Characters/AgentCharacter.tsx`
- Create: `frontend/src/components/Scene3D/Characters/CharacterBody.tsx`
- Create: `frontend/src/components/Scene3D/Characters/StatusOrb.tsx`

This task creates the core agent character as R3F components. Each agent is rendered from API data, not hardcoded — enabling dynamic spawn/retire.

- [ ] **Step 1: Create StatusOrb**

```tsx
// frontend/src/components/Scene3D/Characters/StatusOrb.tsx
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const STATUS_COLORS: Record<string, number> = {
  idle: 0x6b7280, thinking: 0xfbbf24, working: 0x3b82f6,
  coding: 0x3b82f6, searching: 0xf59e0b, talking: 0x22c55e, commanding: 0xfbbf24,
};

interface Props { status: string; zOffset?: number; }

export function StatusOrb({ status, zOffset = 0 }: Props) {
  const ref = useRef<THREE.Mesh>(null!);
  const isActive = status !== 'idle';

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    ref.current.position.y = 1.2 + Math.sin(t * 2 + zOffset) * 0.07;
    (ref.current.material as THREE.MeshBasicMaterial).opacity = isActive ? 0.7 + Math.sin(t * 3) * 0.2 : 0.3;
  });

  return (
    <mesh ref={ref} position={[0, 1.2, 0]}>
      <sphereGeometry args={[0.065, 8, 8]} />
      <meshBasicMaterial color={STATUS_COLORS[status] || STATUS_COLORS.idle} transparent opacity={0.5} />
    </mesh>
  );
}
```

- [ ] **Step 2: Create CharacterBody**

A simplified but complete character body with hat support. Port of the `mkChar` function.

```tsx
// frontend/src/components/Scene3D/Characters/CharacterBody.tsx
import * as THREE from 'three';

interface Props {
  skinColor: number;
  bodyColor: number;
  hat: string;
  agentColor: number;
}

export function CharacterBody({ skinColor, bodyColor, hat, agentColor }: Props) {
  const col = new THREE.Color(agentColor);

  return (
    <group position={[0, 0, 0.55]}>
      {/* Legs */}
      <mesh position={[-0.09, 0.15, 0.05]}><boxGeometry args={[0.12, 0.3, 0.12]} /><meshStandardMaterial color={bodyColor} roughness={0.6} /></mesh>
      <mesh position={[0.09, 0.15, 0.05]}><boxGeometry args={[0.12, 0.3, 0.12]} /><meshStandardMaterial color={bodyColor} roughness={0.6} /></mesh>
      {/* Feet */}
      <mesh position={[-0.09, 0.03, 0.08]}><boxGeometry args={[0.12, 0.06, 0.16]} /><meshStandardMaterial color={0x1a1a1a} /></mesh>
      <mesh position={[0.09, 0.03, 0.08]}><boxGeometry args={[0.12, 0.06, 0.16]} /><meshStandardMaterial color={0x1a1a1a} /></mesh>
      {/* Torso */}
      <mesh position={[0, 0.52, 0]}><boxGeometry args={[0.36, 0.4, 0.22]} /><meshStandardMaterial color={bodyColor} roughness={0.5} metalness={0.1} emissive={col} emissiveIntensity={0.04} /></mesh>
      {/* Arms */}
      <mesh position={[-0.25, 0.48, 0]}><boxGeometry args={[0.09, 0.32, 0.09]} /><meshStandardMaterial color={bodyColor} roughness={0.6} /></mesh>
      <mesh position={[0.25, 0.48, 0]}><boxGeometry args={[0.09, 0.32, 0.09]} /><meshStandardMaterial color={bodyColor} roughness={0.6} /></mesh>
      {/* Hands */}
      <mesh position={[-0.25, 0.3, 0]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color={skinColor} roughness={0.7} /></mesh>
      <mesh position={[0.25, 0.3, 0]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color={skinColor} roughness={0.7} /></mesh>
      {/* Head */}
      <mesh position={[0, 0.82, 0]}><boxGeometry args={[0.26, 0.26, 0.22]} /><meshStandardMaterial color={skinColor} roughness={0.65} /></mesh>
      {/* Eyes */}
      <mesh position={[-0.06, 0.84, 0.11]}><boxGeometry args={[0.045, 0.045, 0.015]} /><meshBasicMaterial color={0x333333} /></mesh>
      <mesh position={[0.06, 0.84, 0.11]}><boxGeometry args={[0.045, 0.045, 0.015]} /><meshBasicMaterial color={0x333333} /></mesh>
      {/* Mouth */}
      <mesh position={[0, 0.76, 0.11]}><boxGeometry args={[0.07, 0.018, 0.01]} /><meshStandardMaterial color={0x8b4513} /></mesh>

      {/* Hat */}
      {hat === 'crown' && (
        <group>
          <mesh position={[0, 0.98, 0]}><boxGeometry args={[0.28, 0.12, 0.24]} /><meshStandardMaterial color={0xfbbf24} metalness={0.8} roughness={0.2} /></mesh>
          {[-0.08, 0, 0.08].map(x => <mesh key={x} position={[x, 1.08, 0]}><boxGeometry args={[0.04, 0.06, 0.04]} /><meshStandardMaterial color={0xfbbf24} metalness={0.9} /></mesh>)}
        </group>
      )}
      {(hat === 'cap' || hat === 'redcap') && (
        <group>
          <mesh position={[0, 0.97, 0]}><boxGeometry args={[0.28, 0.05, 0.24]} /><meshStandardMaterial color={hat === 'redcap' ? 0xef4444 : agentColor} /></mesh>
          <mesh position={[0, 0.96, 0.14]}><boxGeometry args={[0.1, 0.02, 0.08]} /><meshStandardMaterial color={hat === 'redcap' ? 0xef4444 : agentColor} /></mesh>
        </group>
      )}
      {hat === 'nurse' && (
        <group>
          <mesh position={[0, 0.97, 0]}><boxGeometry args={[0.2, 0.07, 0.14]} /><meshStandardMaterial color={0xffffff} /></mesh>
          <mesh position={[0, 0.98, 0.07]}><boxGeometry args={[0.06, 0.04, 0.02]} /><meshStandardMaterial color={0xef4444} /></mesh>
        </group>
      )}
      {hat === 'phones' && (
        <group>
          <mesh position={[0, 0.9, 0]}><torusGeometry args={[0.15, 0.018, 6, 12]} /><meshStandardMaterial color={0x333333} metalness={0.6} /></mesh>
          <mesh position={[-0.15, 0.84, 0]}><boxGeometry args={[0.055, 0.065, 0.055]} /><meshStandardMaterial color={0x333333} /></mesh>
          <mesh position={[0.15, 0.84, 0]}><boxGeometry args={[0.055, 0.065, 0.055]} /><meshStandardMaterial color={0x333333} /></mesh>
        </group>
      )}
      {hat === 'pilot' && (
        <group>
          <mesh position={[0, 0.97, 0]}><boxGeometry args={[0.28, 0.06, 0.24]} /><meshStandardMaterial color={0x1a2744} /></mesh>
          <mesh position={[0, 0.96, 0.13]}><boxGeometry args={[0.3, 0.02, 0.08]} /><meshStandardMaterial color={0x1a2744} /></mesh>
        </group>
      )}
      {hat === 'bell' && (
        <group>
          <mesh position={[0, 0.97, 0]}><cylinderGeometry args={[0.13, 0.11, 0.1, 8]} /><meshStandardMaterial color={0x4a1942} /></mesh>
          <mesh position={[0, 1.04, 0]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color={agentColor} /></mesh>
        </group>
      )}
      {hat === 'hood' && (
        <mesh position={[0, 0.93, -0.05]}><boxGeometry args={[0.15, 0.08, 0.13]} /><meshStandardMaterial color={bodyColor} /></mesh>
      )}
      {hat === 'hair' && (
        <mesh position={[0, 0.96, 0]}><boxGeometry args={[0.26, 0.04, 0.22]} /><meshStandardMaterial color={0x2a1a0a} /></mesh>
      )}
    </group>
  );
}
```

- [ ] **Step 3: Create AgentCharacter**

```tsx
// frontend/src/components/Scene3D/Characters/AgentCharacter.tsx
import { useRef, useCallback } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { CharacterBody } from './CharacterBody';
import { StatusOrb } from './StatusOrb';

// Visual data for agent positioning and appearance
export const AGENT_VISUALS: Record<string, { x: number; z: number; skin: number; body: number; hat: string }> = {
  'ceo': { x: 0, z: -14, skin: 0xf5d5a0, body: 0x0f172a, hat: 'crown' },
  'hr-agent': { x: 2, z: -14, skin: 0xe8c99a, body: 0x064e3b, hat: 'hair' },
  'cargo': { x: 0, z: 0, skin: 0xd4a373, body: 0x92400e, hat: 'cap' },
  'trade-master': { x: -13, z: -9, skin: 0xf5d5a0, body: 0x1e293b, hat: 'hair' },
  'chart-eye': { x: -11, z: -9, skin: 0xe8c99a, body: 0x334155, hat: 'hair' },
  'risk-guard': { x: -13, z: -7, skin: 0xd4a373, body: 0x7f1d1d, hat: 'hair' },
  'quant-brain': { x: -11, z: -7, skin: 0xf5d5a0, body: 0xf0f0f0, hat: 'hair' },
  'clinic-dir': { x: 11, z: -9, skin: 0xe8c99a, body: 0xffffff, hat: 'hair' },
  'patient-care': { x: 13, z: -9, skin: 0xd4a373, body: 0xe0f2fe, hat: 'nurse' },
  'hotel-mgr': { x: -13, z: 7, skin: 0xf5d5a0, body: 0x1a1a2e, hat: 'hair' },
  'travel-plan': { x: -11, z: 7, skin: 0xe8c99a, body: 0x1e3a5f, hat: 'pilot' },
  'concierge': { x: -12, z: 9, skin: 0xd4a373, body: 0x4a1942, hat: 'bell' },
  'tech-lead': { x: 11, z: 7, skin: 0xf5d5a0, body: 0x374151, hat: 'phones' },
  'full-stack': { x: 13, z: 7, skin: 0xe8c99a, body: 0x1e1b4b, hat: 'hood' },
  'data-ops': { x: 12, z: 9, skin: 0xd4a373, body: 0x312e81, hat: 'hair' },
  'debugger': { x: 11, z: 9, skin: 0xf5d5a0, body: 0x450a0a, hat: 'redcap' },
};

interface Props {
  agentId: string;
  icon: string;
  color: string;
  status: string;
  isSelected: boolean;
  onClick: () => void;
}

export function AgentCharacter({ agentId, icon, color, status, isSelected, onClick }: Props) {
  const groupRef = useRef<THREE.Group>(null!);
  const visual = AGENT_VISUALS[agentId];

  // Dynamically spawned agents get auto-positioned if no visual data
  const posX = visual?.x ?? Math.random() * 20 - 10;
  const posZ = visual?.z ?? Math.random() * 20 - 10;

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onClick();
  }, [onClick]);

  return (
    <group ref={groupRef} position={[posX, 0, posZ]} onClick={handleClick}>
      {/* Desk */}
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[1.4, 0.07, 0.65]} />
        <meshStandardMaterial color={0x1a1f33} roughness={0.5} metalness={0.3} />
      </mesh>
      {/* Monitor */}
      <mesh position={[0, 0.95, -0.15]}>
        <boxGeometry args={[0.65, 0.45, 0.04]} />
        <meshStandardMaterial color={0x0c0f1a} roughness={0.2} metalness={0.85} />
      </mesh>
      {/* Chair */}
      <mesh position={[0, 0.45, 0.55]}>
        <boxGeometry args={[0.35, 0.04, 0.35]} />
        <meshStandardMaterial color={0x2a2f45} />
      </mesh>

      {/* Character body */}
      <CharacterBody
        skinColor={visual?.skin ?? 0xf5d5a0}
        bodyColor={visual?.body ?? 0x374151}
        hat={visual?.hat ?? 'hair'}
        agentColor={parseInt(color.replace('#', ''), 16)}
      />

      {/* Status orb */}
      <StatusOrb status={status} zOffset={posZ} />

      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.9, 1.1, 32]} />
          <meshBasicMaterial color={parseInt(color.replace('#', ''), 16)} transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Agent label (on hover/select) */}
      {isSelected && (
        <Html position={[0, 1.6, 0]} center distanceFactor={8}>
          <div className="bg-[#0a0b14ee] border border-gray-700 rounded px-2 py-1 text-[10px] text-white font-mono whitespace-nowrap pointer-events-none">
            {icon} {agentId}
          </div>
        </Html>
      )}

      {/* Desk light */}
      <pointLight color={parseInt(color.replace('#', ''), 16)} intensity={0.15} distance={2} position={[0, 0.2, 0.55]} />
    </group>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/Scene3D/Characters/
git commit -m "feat: add R3F agent character components — AgentCharacter, CharacterBody, StatusOrb"
```

---

### Task 18: Wire R3F Scene into App (replace old Scene3D)

**Files:**
- Modify: `frontend/src/App.tsx`
- Delete: `frontend/src/components/Scene3D/Scene3D.tsx` (old raw Three.js)
- Delete: `frontend/src/components/Scene3D/scene-data.ts` (old data, now in AgentCharacter)

- [ ] **Step 1: Update App.tsx to use CoworkScene with R3F components**

Replace the `Scene3D` import and usage in App.tsx:

```tsx
import { CoworkScene } from './components/Scene3D/CoworkScene';
import { CeoPlatform } from './components/Scene3D/Buildings/CeoPlatform';
import { CargoHub } from './components/Scene3D/Buildings/CargoHub';
import { DepartmentBuilding } from './components/Scene3D/Buildings/DepartmentBuilding';
import { AgentCharacter } from './components/Scene3D/Characters/AgentCharacter';
```

Replace the `<div className="flex-1 relative">` section with:

```tsx
      <div className="flex-1 relative">
        <CoworkScene>
          <CeoPlatform />
          <CargoHub />
          <DepartmentBuilding position={[-12, 0, -8]} size={[6, 5, 4.5]} color={0xf59e0b} />
          <DepartmentBuilding position={[12, 0, -8]} size={[5, 4, 3.5]} color={0x22d3ee} />
          <DepartmentBuilding position={[-12, 0, 8]} size={[6, 5, 5.5]} color={0xec4899} />
          <DepartmentBuilding position={[12, 0, 8]} size={[6, 5, 4.5]} color={0xa855f7} />

          {store.agents.filter(a => a.isBase !== false).map(agent => (
            <AgentCharacter
              key={agent.id}
              agentId={agent.id}
              icon={agent.icon}
              color={agent.color}
              status={store.statuses[agent.id] || 'idle'}
              isSelected={store.selectedId === agent.id}
              onClick={() => store.setSelectedId(agent.id)}
            />
          ))}
        </CoworkScene>

        {selectedAgent && (
          <DetailPanel
            agent={selectedAgent}
            status={store.statuses[selectedAgent.id] || 'idle'}
            onClose={() => store.setSelectedId(null)}
            onChat={() => setChatAgentId(selectedAgent.id)}
          />
        )}

        {chatAgent && (
          <ChatPanel agent={chatAgent} onClose={() => setChatAgentId(null)} />
        )}
      </div>
```

- [ ] **Step 2: Delete old Scene3D files**

```bash
rm frontend/src/components/Scene3D/Scene3D.tsx
rm frontend/src/components/Scene3D/scene-data.ts
rm frontend/src/components/Scene3D/Scene.tsx
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: replace raw Three.js with R3F — full 3D scene migration complete"
```

---

### Task 19: Final Integration Test

- [ ] **Step 1: Start PostgreSQL**

Run: `docker compose up db -d`
Expected: PostgreSQL running on port 5432

- [ ] **Step 2: Start backend**

Run: `cd backend/src/CoworkArmy && dotnet run`
Expected: Server running on port 8888, "Autonomous loop started" in logs

- [ ] **Step 3: Test health endpoint**

Run: `curl http://localhost:8888/health`
Expected: `{"status":"ok","version":"9.0",...}`

- [ ] **Step 4: Test agents endpoint**

Run: `curl http://localhost:8888/api/agents`
Expected: JSON array with 16 agents (15 original + HR Agent)

- [ ] **Step 5: Start frontend**

Run: `cd frontend && npm run dev`
Expected: Vite dev server on port 5173

- [ ] **Step 6: Open browser and verify**

Open: `http://localhost:5173`
Expected:
- Sidebar shows 16 agents across 7 departments (including HR)
- 3D scene renders with buildings, characters, animations
- Clicking an agent opens DetailPanel
- "Sohbet Et" button opens ChatPanel
- EventLog shows autonomous events

- [ ] **Step 7: Test chat (requires ANTHROPIC_API_KEY)**

Set env var: `ANTHROPIC_API_KEY=sk-ant-xxx`
In ChatPanel, type "Merhaba" and press Enter
Expected: LLM response appears, tokens and cost shown

- [ ] **Step 8: Test budget endpoint**

Run: `curl http://localhost:8888/api/budget/status`
Expected: JSON with globalTodayUsd, caps, per-agent usage

- [ ] **Step 9: Final commit**

```bash
git add -A
git commit -m "feat: Phase 1 complete — R3F + LLM + budget caps + chat + PostgreSQL"
```

---

## Summary

| Task | Description | Layer | Chunk |
|------|-------------|-------|-------|
| 1 | Docker Compose + PostgreSQL | DevOps | 1 |
| 2 | ILlmProvider interface | Backend | 1 |
| 3 | Anthropic provider implementation | Backend | 1 |
| 4 | Budget guard + LLM usage tracking | Backend | 1 |
| 5 | Agent state persistence | Backend | 1 |
| 6 | Chat endpoint (CEO talks via LLM) | Backend | 1 |
| 7 | Update database/schema.sql (full PG conversion) | Database | 1 |
| 8 | Add HR Agent to seeder | Backend | 1 |
| 9 | Frontend deps + Tailwind config | Frontend | 2 |
| 10 | Zustand store | Frontend | 2 |
| 11 | Types + API client updates | Frontend | 2 |
| 12 | ChatPanel + useChat hook | Frontend | 2 |
| 13 | Wire ChatPanel into App | Frontend | 2 |
| 14 | Update SignalR hook for BudgetWarning | Frontend | 2 |
| 15 | R3F CoworkScene + Environment | Frontend | 3 |
| 16 | R3F Buildings (DepartmentBuilding, CeoPlatform, CargoHub) | Frontend | 3 |
| 17 | R3F AgentCharacter (dynamic from API) | Frontend | 3 |
| 18 | Wire R3F into App, delete old Scene3D | Frontend | 3 |
| 19 | Final integration test | Full Stack | 3 |

**Total: 19 tasks, ~60 steps, 3 chunks**
