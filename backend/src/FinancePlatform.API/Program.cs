using Serilog;
using Serilog.Events;
using Microsoft.Extensions.Options;
using Prometheus;
using FinancePlatform.Infrastructure;
using FinancePlatform.Infrastructure.Security;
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

var sentryDsn = Environment.GetEnvironmentVariable("SENTRY_DSN")
    ?? Environment.GetEnvironmentVariable("Sentry__Dsn")
    ?? "";

var logConfig = new LoggerConfiguration()
    .MinimumLevel.Information()
    .MinimumLevel.Override("Microsoft.AspNetCore", LogEventLevel.Warning)
    .MinimumLevel.Override("Microsoft.EntityFrameworkCore", LogEventLevel.Warning)
    .Enrich.FromLogContext()
    .Enrich.WithMachineName()
    .Enrich.WithThreadId()
    .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {Message:lj} {Properties:j}{NewLine}{Exception}")
    .WriteTo.File(
        path: "logs/u2algo-.log",
        rollingInterval: RollingInterval.Day,
        retainedFileCountLimit: 7,
        outputTemplate: "{Timestamp:o} [{Level:u3}] {Message:lj} {Properties:j}{NewLine}{Exception}");

if (!string.IsNullOrEmpty(sentryDsn))
{
    logConfig = logConfig.WriteTo.Sentry(o =>
    {
        o.Dsn = sentryDsn;
        o.MinimumBreadcrumbLevel = LogEventLevel.Information;
        o.MinimumEventLevel = LogEventLevel.Error;
    });
}

Log.Logger = logConfig.CreateLogger();

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog();

var webSentryDsn = builder.Configuration["Sentry:Dsn"]
    ?? Environment.GetEnvironmentVariable("SENTRY_DSN")
    ?? "";
if (webSentryDsn.StartsWith("${")) webSentryDsn = "";
if (!string.IsNullOrEmpty(webSentryDsn))
{
    builder.WebHost.UseSentry(o =>
    {
        o.Dsn = webSentryDsn;
        o.Environment = builder.Environment.EnvironmentName;
        o.TracesSampleRate = builder.Environment.IsProduction() ? 0.2 : 1.0;
        o.SendDefaultPii = false;
        o.MinimumBreadcrumbLevel = LogLevel.Information;
        o.MinimumEventLevel = LogLevel.Error;
        o.AttachStacktrace = true;
        o.MaxBreadcrumbs = 50;
    });
}

var portEnv = Environment.GetEnvironmentVariable("PORT");
if (int.TryParse(portEnv, out var port) && port > 0)
{
    Console.WriteLine($"[STARTUP] PORT={port} — binding to http://0.0.0.0:{port}");
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}
else if (!builder.Environment.IsDevelopment())
{
    Console.WriteLine("[STARTUP] PORT not set — binding to http://0.0.0.0:8080");
    builder.WebHost.UseUrls("http://0.0.0.0:8080");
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
    options.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo
    {
        Title = "u2Algo Trading Platform API",
        Version = "v1",
        Description = "AI-powered crypto trading platform — strategies, backtesting, bot deployment, education, and u2Coin economy.",
        Contact = new Microsoft.OpenApi.Models.OpenApiContact
        {
            Name = "u2Algo Support",
            Url = new Uri("https://u2algo.com")
        }
    });

    options.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = Microsoft.OpenApi.Models.SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = Microsoft.OpenApi.Models.ParameterLocation.Header,
        Description = "JWT token from POST /api/auth/signin. Example: Bearer eyJhbGciOiJIUzI1NiIs..."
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

    // Include XML comments for rich Swagger docs
    var xmlFile = $"{System.Reflection.Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    if (File.Exists(xmlPath))
        options.IncludeXmlComments(xmlPath);
});

builder.Services.AddMemoryCache();
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.MimeTypes = new[] { "application/json", "text/html", "text/plain", "application/javascript", "text/css" };
});
builder.Services.AddInfrastructure();
builder.Services.AddHttpClient("CoinalyzeFunding", client =>
{
    client.Timeout = TimeSpan.FromSeconds(20);
    client.DefaultRequestHeaders.Add("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");
});
builder.Services.AddSingleton<FinancePlatform.API.Services.CoinalyzeFundingScraper>();
builder.Services.AddSingleton<FinancePlatform.API.Services.FundingRateService>();
builder.Services.Configure<FinancePlatform.API.Services.TelegramOptions>(builder.Configuration.GetSection("Telegram"));
builder.Services.AddSingleton<FinancePlatform.API.Services.TelegramSignalService>();
builder.Services.AddScoped<FinancePlatform.API.Services.FundingMsbSetupService>();
builder.Services.AddScoped<FinancePlatform.API.Services.IAuditService, FinancePlatform.API.Services.AuditService>();
builder.Services.AddScoped<FinancePlatform.API.Services.IPermissionService, FinancePlatform.API.Services.PermissionService>();

// Notification Dispatch — channel-specific senders + orchestrator
builder.Services.AddSingleton<FinancePlatform.Application.Interfaces.ITelegramNotifier, FinancePlatform.API.Services.TelegramNotifier>();
builder.Services.AddSingleton<FinancePlatform.Application.Interfaces.IEmailNotifier, FinancePlatform.API.Services.EmailNotifier>();
builder.Services.AddScoped<FinancePlatform.Application.Interfaces.INotificationDispatcher, FinancePlatform.API.Services.NotificationDispatcher>();

builder.Services.Configure<AuthOptions>(builder.Configuration.GetSection("Auth"));
builder.Services.AddSingleton<PostgresAuthRepository>();
builder.Services.AddSingleton<IAuthRepository>(sp => sp.GetRequiredService<PostgresAuthRepository>());
builder.Services.AddSingleton<AlertRepository>();
builder.Services.AddSingleton<JwtTokenService>();
builder.Services.AddSingleton<ITwoFactorService, TwoFactorService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddSingleton<IPasswordHasher<AuthService.PasswordHasherUser>, PasswordHasher<AuthService.PasswordHasherUser>>();
builder.Services.AddHttpClient<FinancePlatform.API.Services.ResendEmailService>();
builder.Services.AddScoped<FinancePlatform.API.Services.IEmailService, FinancePlatform.API.Services.ResendEmailService>();
builder.Services.AddSingleton<FinancePlatform.API.Services.AlertBackgroundService>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<FinancePlatform.API.Services.AlertBackgroundService>());

// First-purchase discount service (shared by all payment providers)
builder.Services.AddSingleton<FinancePlatform.API.Services.FirstPurchaseDiscountService>();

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
var connStr = builder.Configuration.GetConnectionString("DefaultConnection");
// Skip config value if it's a shell placeholder like ${VAR} or empty
if (string.IsNullOrEmpty(connStr) || connStr.StartsWith("${"))
{
    // Try DATABASE_PRIVATE_URL first (Railway internal network), then DATABASE_URL
    // Use NullIfEmpty because Railway may set the var to "" instead of leaving it unset
    connStr = NullIfEmpty(Environment.GetEnvironmentVariable("DATABASE_PRIVATE_URL"))
        ?? NullIfEmpty(Environment.GetEnvironmentVariable("DATABASE_URL"));
}
static string? NullIfEmpty(string? s) => string.IsNullOrWhiteSpace(s) ? null : s;
Console.WriteLine($"[STARTUP] DB connection: {(string.IsNullOrEmpty(connStr) ? "NOT CONFIGURED" : connStr[..Math.Min(connStr.Length, 30)] + "...")}");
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
builder.Services.AddHostedService<FinancePlatform.API.Services.AiEngineWebSocketSubscriber>();

// Admin user seed (runs once on startup when ADMIN_SEED_EMAIL is set)
builder.Services.AddHostedService<FinancePlatform.API.Services.AdminSeedService>();


// Encryption Service — AES-256-GCM for sensitive data (e.g., TOTP secrets)
var masterKey = builder.Configuration["Encryption:MasterKey"]
    ?? Environment.GetEnvironmentVariable("MASTER_ENCRYPTION_KEY");
// Resolve shell placeholder from appsettings.Production.json
if (masterKey?.StartsWith("${") == true)
    masterKey = Environment.GetEnvironmentVariable(masterKey.TrimStart('$', '{').TrimEnd('}'));
if (!string.IsNullOrEmpty(masterKey))
{
    builder.Services.AddSingleton<IEncryptionService>(new EncryptionService(masterKey));
}
else
{
    // Dev fallback — generate a random key (data is not persistent across restarts)
    var devKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    builder.Services.AddSingleton<IEncryptionService>(new EncryptionService(devKey));
    Console.WriteLine("⚠️  WARNING: MASTER_ENCRYPTION_KEY not configured. Using ephemeral dev key (encrypted data lost on restart).");
}

var authOptions = builder.Configuration.GetSection("Auth").Get<AuthOptions>() ?? new AuthOptions();
// Detect unresolved shell placeholders like "${JWT_SIGNING_KEY}" from appsettings
if (authOptions.SigningKey?.StartsWith("${") == true)
{
    var envKeyName = authOptions.SigningKey.TrimStart('$', '{').TrimEnd('}');
    authOptions.SigningKey = Environment.GetEnvironmentVariable(envKeyName) ?? string.Empty;
}
if (authOptions.SigningKey?.StartsWith("${") != true
    && !string.IsNullOrWhiteSpace(authOptions.SigningKeyPrevious)
    && authOptions.SigningKeyPrevious.StartsWith("${"))
{
    var envKeyName = authOptions.SigningKeyPrevious.TrimStart('$', '{').TrimEnd('}');
    authOptions.SigningKeyPrevious = Environment.GetEnvironmentVariable(envKeyName) ?? string.Empty;
}
if (string.IsNullOrWhiteSpace(authOptions.SigningKey))
{
    var fallbackKey = "EPHEMERAL-KEY-SET-Auth__SigningKey-" + Guid.NewGuid().ToString("N");
    authOptions.SigningKey = fallbackKey;
    Console.WriteLine("⚠️  CRITICAL: Auth:SigningKey not configured! Set Auth__SigningKey env var. Using ephemeral key (JWTs invalid on restart).");
}

var signingKey = authOptions.SigningKey;
var previousKey = authOptions.SigningKeyPrevious
    ?? builder.Configuration["Auth:SigningKeyPrevious"]
    ?? Environment.GetEnvironmentVariable("JWT_SIGNING_KEY_PREVIOUS");
if (previousKey?.StartsWith("${") == true)
    previousKey = Environment.GetEnvironmentVariable(previousKey.TrimStart('$', '{').TrimEnd('}'));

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
            IssuerSigningKeyResolver = (token, securityToken, kid, parameters) =>
            {
                var keys = new List<SecurityKey> { new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)) };
                if (!string.IsNullOrEmpty(previousKey))
                    keys.Add(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(previousKey)));
                return keys;
            },
            ClockSkew = TimeSpan.FromSeconds(10)
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var token = context.Request.Cookies["access_token"];
                if (!string.IsNullOrEmpty(token))
                {
                    context.Token = token;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

var healthChecks = builder.Services.AddHealthChecks();
// Only add PostgreSQL health check if we have a valid connection string
if (!string.IsNullOrEmpty(connStr))
{
    healthChecks.AddNpgSql(
        connectionString: connStr,
        name: "postgresql",
        tags: new[] { "ready" });
}

// Rate limiting — .NET 9 built-in
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;

    options.AddFixedWindowLimiter("auth", opt =>
    {
        opt.PermitLimit = 20;  // was 5 — raised to handle auto-refresh retries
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

    options.AddFixedWindowLimiter("betting", opt =>
    {
        opt.PermitLimit = 10;
        opt.Window = TimeSpan.FromMinutes(1);
    });

    options.AddFixedWindowLimiter("coin-purchase", opt =>
    {
        opt.PermitLimit = 5;
        opt.Window = TimeSpan.FromMinutes(1);
    });

    // Tier-based global limiter: Free=30, Pro=120, Premium=200 req/min
    // Anonymous (unauthenticated): 30 req/min
    // Testing environment: high limit to avoid flaky tests
    var isTesting = builder.Environment.IsEnvironment("Testing");
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
    {
        if (isTesting)
        {
            return RateLimitPartition.GetNoLimiter("testing");
        }

        var userId = context.User?.FindFirst("sub")?.Value;
        if (!string.IsNullOrEmpty(userId))
        {
            // Plan-tier detection from claims (set by JWT)
            var planClaim = context.User?.FindFirst("plan")?.Value ?? "free";
            var (limit, tier) = planClaim switch
            {
                "premium" => (200, "premium"),
                "pro" => (120, "pro"),
                _ => (30, "free")  // Free tier or no plan
            };

            return RateLimitPartition.GetSlidingWindowLimiter(
                partitionKey: $"user:{userId}:{tier}",
                factory: _ => new SlidingWindowRateLimiterOptions
                {
                    PermitLimit = limit,
                    Window = TimeSpan.FromMinutes(1),
                    SegmentsPerWindow = 6  // 10-second segments for smoother distribution
                });
        }

        // Anonymous users: 30 req/min keyed by IP
        var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetSlidingWindowLimiter(
            partitionKey: $"ip:{ip}",
            factory: _ => new SlidingWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                SegmentsPerWindow = 6
            });
    });

    // Custom 429 response with Retry-After and X-RateLimit headers
    options.OnRejected = async (context, ct) =>
    {
        context.HttpContext.Response.StatusCode = 429;
        context.HttpContext.Response.Headers["Retry-After"] = "60";

        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            context.HttpContext.Response.Headers["Retry-After"] = ((int)retryAfter.TotalSeconds).ToString();

        context.HttpContext.Response.Headers["X-RateLimit-Remaining"] = "0";
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsync(
            """{"error":"Rate limit exceeded. Please slow down.","retryAfterSeconds":60}""", ct);
    };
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
            .WithHeaders("Authorization", "Content-Type", "Accept", "X-Requested-With", "X-CSRF-Token")
            .WithMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
            .AllowCredentials()
            .WithExposedHeaders("X-CSRF-Token");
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
app.UseResponseCompression();

// Run database migrations (skip in Testing environment — no real DB)
if (!app.Environment.IsEnvironment("Testing"))
{
    var dataSource = app.Services.GetService<Npgsql.NpgsqlDataSource>();
    if (dataSource != null)
    {
        var migrationsPath = Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "database", "postgres");
        // Also check relative to working directory (Railway)
        if (!Directory.Exists(migrationsPath))
            migrationsPath = Path.Combine(Directory.GetCurrentDirectory(), "database", "postgres");
        if (!Directory.Exists(migrationsPath))
            migrationsPath = "/app/database/postgres"; // Docker/Railway path

        try
        {
            using var migrationCts = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            await FinancePlatform.API.Helpers.MigrationRunner.RunMigrationsAsync(dataSource, migrationsPath, migrationCts.Token);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"⚠️  WARNING: Database migration failed: {ex.Message}. App will start without migrations — they will run on next deploy.");
        }
    }

}

if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing"))
{
    app.UseSwagger(c => c.RouteTemplate = "api/docs/{documentName}/swagger.json");
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/api/docs/v1/swagger.json", "u2Algo API v1");
        c.RoutePrefix = "api/docs";
    });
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

app.UseSerilogRequestLogging(options =>
{
    options.EnrichDiagnosticContext = (diagnosticContext, httpContext) =>
    {
        var userId = httpContext.User.FindFirst("sub")?.Value;
        if (userId != null) diagnosticContext.Set("UserId", userId);
        diagnosticContext.Set("RequestId", httpContext.TraceIdentifier);
    };
    options.MessageTemplate = "HTTP {RequestMethod} {RequestPath} responded {StatusCode} in {Elapsed:0.0000}ms";
});

app.UseCors("Default");

app.UseWebSockets(new WebSocketOptions
{
    KeepAliveInterval = TimeSpan.FromSeconds(30),
});

app.UseAuthentication();
app.UseMiddleware<FinancePlatform.API.Middleware.CsrfMiddleware>();
app.UseMiddleware<FinancePlatform.API.Middleware.AuditMiddleware>();
app.UseAuthorization();
app.UseRateLimiter();

app.UseHttpMetrics(options =>
{
    options.ReduceStatusCodeCardinality();
});

app.MapHealthChecks("/health/live", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = _ => false,
    ResponseWriter = async (context, _) =>
    {
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsync("{\"status\":\"healthy\"}");
    }
});

app.MapHealthChecks("/health/ready", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        var result = System.Text.Json.JsonSerializer.Serialize(new
        {
            status = report.Status.ToString(),
            checks = report.Entries.Select(e => new { name = e.Key, status = e.Value.Status.ToString() })
        });
        await context.Response.WriteAsync(result);
    }
}).RequireAuthorization(policy => policy.RequireRole("admin"));

app.MapGet("/health", context =>
{
    context.Response.Redirect("/health/live", permanent: true);
    return Task.CompletedTask;
});

app.MapMetrics("/metrics").RequireAuthorization(policy => policy.RequireRole("admin"));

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

// Required for WebApplicationFactory<Program> in integration tests
public partial class Program { }
