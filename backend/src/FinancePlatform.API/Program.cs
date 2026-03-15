using Microsoft.Extensions.Options;
using FinancePlatform.Infrastructure;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text;
using System.Threading.RateLimiting;
using FinancePlatform.API.Auth;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using FluentValidation;
using FluentValidation.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

var portEnv = Environment.GetEnvironmentVariable("PORT");
if (int.TryParse(portEnv, out var port) && port > 0)
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 10 * 1024 * 1024; // 10 MB
});

builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
});
builder.Services.AddFluentValidationAutoValidation();
builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = Microsoft.OpenApi.Models.SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = Microsoft.OpenApi.Models.ParameterLocation.Header,
        Description = "JWT Authorization header using the Bearer scheme."
    });

    options.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement
    {
        {
            new Microsoft.OpenApi.Models.OpenApiSecurityScheme
            {
                Reference = new Microsoft.OpenApi.Models.OpenApiReference
                {
                    Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddMemoryCache();
builder.Services.AddInfrastructure();
builder.Services.AddSingleton<FinancePlatform.API.Services.CoinalyzeFundingScraper>();
builder.Services.AddSingleton<FinancePlatform.API.Services.FundingRateService>();
builder.Services.Configure<FinancePlatform.API.Services.TelegramOptions>(builder.Configuration.GetSection("Telegram"));
builder.Services.AddSingleton<FinancePlatform.API.Services.TelegramSignalService>();
builder.Services.AddScoped<FinancePlatform.API.Services.FundingMsbSetupService>();

builder.Services.Configure<AuthOptions>(builder.Configuration.GetSection("Auth"));
builder.Services.AddSingleton<PostgresAuthRepository>();
builder.Services.AddSingleton<IAuthRepository>(sp => sp.GetRequiredService<PostgresAuthRepository>());
builder.Services.AddSingleton<AlertRepository>();
builder.Services.AddSingleton<JwtTokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddSingleton<IPasswordHasher<AuthService.PasswordHasherUser>, PasswordHasher<AuthService.PasswordHasherUser>>();
builder.Services.AddHttpClient<FinancePlatform.API.Services.ResendEmailService>();
builder.Services.AddScoped<FinancePlatform.API.Services.IEmailService, FinancePlatform.API.Services.ResendEmailService>();
builder.Services.AddSingleton<FinancePlatform.API.Services.AlertBackgroundService>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<FinancePlatform.API.Services.AlertBackgroundService>());

// Stripe Payments
builder.Services.Configure<FinancePlatform.API.Services.StripeOptions>(builder.Configuration.GetSection("Stripe"));
builder.Services.AddSingleton<FinancePlatform.API.Services.StripeService>();

// Crypto Payments (NOWPayments — USDT)
builder.Services.Configure<FinancePlatform.API.Services.NowPaymentsOptions>(builder.Configuration.GetSection("NowPayments"));
builder.Services.AddHttpClient<FinancePlatform.API.Services.NowPaymentsService>();

// PayTR Payments (Turkish gateway)
builder.Services.Configure<FinancePlatform.API.Services.PayTrOptions>(builder.Configuration.GetSection("PayTr"));
builder.Services.AddHttpClient<FinancePlatform.API.Services.PayTrService>();

// iyzico Payments (Turkish gateway)
builder.Services.Configure<FinancePlatform.API.Services.IyzicoOptions>(builder.Configuration.GetSection("Iyzico"));
builder.Services.AddSingleton<FinancePlatform.API.Services.IyzicoService>();

// AI Services — Claude primary + Gemini fallback
builder.Services.AddHttpClient<FinancePlatform.API.Services.GeminiService>();
builder.Services.AddScoped<FinancePlatform.API.Services.GeminiService>();

builder.Services.AddHttpClient<FinancePlatform.API.Services.AnthropicService>();
builder.Services.AddScoped<FinancePlatform.API.Services.IAIAgentService, FinancePlatform.API.Services.AnthropicService>();

// Trading Expert AI — SMC + Elliott Wave specialist (age-group aware)
builder.Services.AddHttpClient<FinancePlatform.API.Services.TradingExpertService>();
builder.Services.AddScoped<FinancePlatform.API.Services.TradingExpertService>();

// AI Engine Sidecar (Python)
builder.Services.AddHttpClient<FinancePlatform.API.Services.AiSidecarClient>();

// NpgsqlDataSource — shared singleton for all DB access (controllers, repositories, services)
var connStr = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? Environment.GetEnvironmentVariable("DATABASE_PRIVATE_URL")
    ?? Environment.GetEnvironmentVariable("DATABASE_URL");
if (!string.IsNullOrEmpty(connStr))
{
    // Convert Railway DATABASE_URL format if needed
    if (connStr.StartsWith("postgresql://") || connStr.StartsWith("postgres://"))
    {
        var uri = new Uri(connStr);
        var userInfo = uri.UserInfo.Split(':');
        var username = Uri.UnescapeDataString(userInfo[0]);
        var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty;
        connStr = $"Host={uri.Host};Port={uri.Port};Database={uri.AbsolutePath.TrimStart('/')};Username={username};Password={password}";
    }
    var dataSourceBuilder = new Npgsql.NpgsqlDataSourceBuilder(connStr);
    builder.Services.AddSingleton(dataSourceBuilder.Build());
}

// WebSocket Hub — real-time swarm data broadcasting
builder.Services.AddSingleton<FinancePlatform.API.Hubs.SwarmHub>();
builder.Services.AddHostedService<FinancePlatform.API.Services.SwarmBroadcastService>();

// Admin user seed (runs once on startup when ADMIN_SEED_EMAIL is set)
builder.Services.AddHostedService<FinancePlatform.API.Services.AdminSeedService>();

// u2Coin Wallet & Prediction Settlement
builder.Services.AddSingleton<FinancePlatform.API.Services.WalletService>();
builder.Services.AddHostedService<FinancePlatform.API.Services.PredictionSettlementService>();
builder.Services.AddHostedService<FinancePlatform.API.Services.BotBetSettlementService>();

var authOptions = builder.Configuration.GetSection("Auth").Get<AuthOptions>() ?? new AuthOptions();
if (string.IsNullOrWhiteSpace(authOptions.SigningKey))
{
    if (!builder.Environment.IsDevelopment())
    {
        throw new InvalidOperationException(
            "Auth:SigningKey is required in production. Set Auth__SigningKey environment variable.");
    }
    var fallbackKey = "DEVELOPMENT-FALLBACK-KEY-CHANGE-ME-IN-PRODUCTION-" + Guid.NewGuid().ToString("N");
    authOptions.SigningKey = fallbackKey;
    Console.WriteLine("⚠️  WARNING: Auth:SigningKey not configured. Using auto-generated fallback key (development only).");
}

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
        options.SaveToken = false;

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            ValidateLifetime = true,
            ValidIssuer = authOptions.Issuer,
            ValidAudience = authOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(authOptions.SigningKey)),
            ClockSkew = TimeSpan.FromSeconds(10)
        };
    });

builder.Services.AddAuthorization();

// Rate limiting — .NET 9 built-in
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;

    options.AddFixedWindowLimiter("auth", opt =>
    {
        opt.PermitLimit = 5;
        opt.Window = TimeSpan.FromMinutes(1);
    });

    options.AddFixedWindowLimiter("password-reset", opt =>
    {
        opt.PermitLimit = 3;
        opt.Window = TimeSpan.FromHours(1);
    });

    options.AddFixedWindowLimiter("ai-chat", opt =>
    {
        opt.PermitLimit = 10;
        opt.Window = TimeSpan.FromMinutes(1);
    });

    options.AddFixedWindowLimiter("backtest", opt =>
    {
        opt.PermitLimit = 5;
        opt.Window = TimeSpan.FromMinutes(1);
    });

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 100,
                Window = TimeSpan.FromMinutes(1)
            }));
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("Default", policy =>
    {
        var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
        if (allowedOrigins.Length == 0)
        {
            // Fallback: allow known origins when env var is not configured
            allowedOrigins = new[]
            {
                "https://u2algo.com", "https://www.u2algo.com",
                "https://ualgotrade.com", "https://www.ualgotrade.com",
                "https://school.u2algo.com", "https://games.u2algo.com",
                "http://localhost:3000", "http://localhost:3001", "http://localhost:3002", "http://localhost:3003"
            };
            Console.WriteLine("⚠️  WARNING: Cors:AllowedOrigins not configured. Using default origins. Set Cors__AllowedOrigins__0 for explicit control.");
        }

        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

var app = builder.Build();

// Validate payment provider configuration on startup
var stripeOpts = app.Services.GetService<IOptions<FinancePlatform.API.Services.StripeOptions>>()?.Value;
if (string.IsNullOrEmpty(stripeOpts?.SecretKey))
    Console.WriteLine("⚠️  WARNING: Stripe:SecretKey not configured. Payment processing will fail.");
if (string.IsNullOrEmpty(stripeOpts?.WebhookSecret))
    Console.WriteLine("⚠️  WARNING: Stripe:WebhookSecret not configured. Webhook verification disabled.");

// Global exception handler — must be first middleware
app.UseMiddleware<FinancePlatform.API.Middleware.ExceptionHandlerMiddleware>();
app.UseMiddleware<FinancePlatform.API.Middleware.SecurityHeadersMiddleware>();

// Ensure wallet + purchase tables exist on startup
using (var scope = app.Services.CreateScope())
{
    var wallet = scope.ServiceProvider.GetRequiredService<FinancePlatform.API.Services.WalletService>();
    await wallet.EnsureTablesAsync();
    await wallet.EnsurePurchaseTableAsync();

    // Ensure webhook idempotency table exists
    var dataSource = scope.ServiceProvider.GetService<Npgsql.NpgsqlDataSource>();
    if (dataSource != null)
    {
        await using var idempConn = await dataSource.OpenConnectionAsync();
        await using var cmd = idempConn.CreateCommand();
        cmd.CommandText = @"
            CREATE TABLE IF NOT EXISTS payment_webhook_events (
                event_id TEXT PRIMARY KEY,
                provider TEXT NOT NULL,
                event_type TEXT,
                status TEXT NOT NULL DEFAULT 'processing',
                created_at TIMESTAMPTZ DEFAULT NOW(),
                completed_at TIMESTAMPTZ
            );
        ";
        await cmd.ExecuteNonQueryAsync();

        // Ensure guest AI question tracking table exists
        {
            await using var guestCmd = idempConn.CreateCommand();
            guestCmd.CommandText = @"
                CREATE TABLE IF NOT EXISTS guest_ai_question (
                    id BIGSERIAL PRIMARY KEY,
                    ip_address TEXT NOT NULL,
                    asked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                CREATE INDEX IF NOT EXISTS idx_guest_ai_ip_date
                    ON guest_ai_question (ip_address, asked_at);
            ";
            await guestCmd.ExecuteNonQueryAsync();
        }
    }
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (!app.Environment.IsDevelopment())
{
    var forwardedHeadersOptions = new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
    };
    forwardedHeadersOptions.KnownNetworks.Clear();
    forwardedHeadersOptions.KnownProxies.Clear();
    app.UseForwardedHeaders(forwardedHeadersOptions);
}

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseCors("Default");

app.UseWebSockets(new WebSocketOptions
{
    KeepAliveInterval = TimeSpan.FromSeconds(30),
});

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapGet("/health", () => Results.Ok(new { ok = true }));

// WebSocket endpoint — /ws/swarm
app.Map("/ws/swarm", async (HttpContext context) =>
{
    if (!context.WebSockets.IsWebSocketRequest)
    {
        context.Response.StatusCode = 400;
        await context.Response.WriteAsync("WebSocket connections only");
        return;
    }

    var hub = context.RequestServices.GetRequiredService<FinancePlatform.API.Hubs.SwarmHub>();
    var ws = await context.WebSockets.AcceptWebSocketAsync();
    var clientId = $"ws-{Guid.NewGuid():N}";
    await hub.AcceptAsync(ws, clientId, context.RequestAborted);
});

app.MapControllers();

app.Run();
