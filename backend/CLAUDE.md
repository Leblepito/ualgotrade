# u2Algo Backend — .NET 9 C# Finance Platform API

## Quick Start
```bash
dotnet restore                                     # Install dependencies
dotnet build                                       # Build solution
dotnet run --project src/FinancePlatform.API       # Run API (http://localhost:8080)
dotnet test src/FinancePlatform.Tests              # Run all 27 test files (unit + E2E)
dotnet test --filter "FullyQualifiedName~E2E"      # E2E tests only (WebApplicationFactory)
# Swagger UI: http://localhost:8080/swagger
```

## Tech Stack
- **Framework**: .NET 9 + ASP.NET Core Web API
- **Language**: C# 13
- **Database**: PostgreSQL 15 via Npgsql (direct SQL, NOT EF Core)
- **Auth**: JWT HS256 (15min access + 30-day refresh) + 2FA TOTP
- **Payments**: Stripe, PayTR, Iyzico, NOWPayments (crypto)
- **AI**: Anthropic Claude + Google Gemini + Python AI Engine sidecar
- **Validation**: FluentValidation
- **Logging**: Serilog (structured, rolling file, Sentry)
- **Metrics**: Prometheus (`/metrics`)
- **E2E Testing**: WebApplicationFactory + xUnit (Testing environment)
- **Deploy**: Railway (Docker multi-stage)

## Solution Structure (Clean Architecture)
```
FinancePlatform.sln
src/
  FinancePlatform.API/               # Web API layer
    Controllers/                     # 32 REST controllers
    Services/                        # 35+ business logic services (incl. TelegramSignalService, EmailDripService, CoinalyzeFundingScraper)
    Auth/                            # JWT, 2FA, password hashing, session management
      AuthService.cs                 # SignUp, Login, password verification, lockout
      JwtTokenService.cs             # Generate/validate JWT, key rotation
      TwoFactorService.cs            # TOTP (RFC 6238, Otp.NET)
      PostgresAuthRepository.cs      # User/session/subscription persistence
    Middleware/
      ExceptionHandlerMiddleware.cs  # Global error -> 400/500 + Sentry
      SecurityHeadersMiddleware.cs   # HSTS, CSP, X-Frame-Options
      CsrfMiddleware.cs             # CSRF token validation
    Hubs/
      SwarmHub.cs                    # WebSocket /ws/swarm (agent status broadcast)
    Validators/                      # FluentValidation rules
    Helpers/                         # DB migration runner, webhooks, CSRF
    Program.cs                       # Startup: DI, middleware pipeline, config

  FinancePlatform.Application/       # Interfaces only (abstractions)
    Interfaces/                      # 14 service interfaces

  FinancePlatform.Domain/            # Domain models (zero external deps)
    Models/                          # 14 model files (Agent, Backtest, CopyTrade, Notification, etc.)

  FinancePlatform.Infrastructure/    # Data access & external integrations
    Services/                        # Backtest engine, market data, crypto, trades
    Indicators/                      # RSI, SMA, Elliott Wave, S/R, Market Structure
    Security/
      EncryptionService.cs           # AES-256-GCM for TOTP secrets

  FinancePlatform.Tests/             # 27 test files (unit + E2E)
    Auth/                            # Cookie, refresh token, 2FA, password validation
    Controllers/                     # Account, Admin, Auth, Stripe controller tests
    Middleware/                       # CSRF, exception handler, security headers
    Security/                        # Encryption service tests
    Services/                        # Alert, BotBet, FundingRate, Prediction, Stripe, Wallet
    Validators/                      # Backtest, Game, SignUp validators
    E2E/                             # Integration tests via WebApplicationFactory
      CustomWebApplicationFactory.cs # Test server with "Testing" env (no DB migrations)
      HealthEndpointTests.cs         # /health/live, /health/ready, swagger, security headers
      AuthFlowTests.cs              # Signup, signin, refresh, 2FA, signout, password reset
      CopyTradeTests.cs             # Leaders leaderboard, auth gates
      NotificationPreferenceTests.cs # Notification settings auth gates

database/postgres/                   # 59 SQL migration files
```

## Controllers (32)
| Controller | Route | Purpose |
|-----------|-------|---------|
| AuthController | `/api/auth` | Signup, login, refresh, logout, 2FA |
| AccountController | `/api/account` | Profile, subscription, settings |
| AdminController | `/api/admin` | Grant premium, audit log |
| AIController | `/api/ai` | Claude/Gemini streaming chat |
| AgentSwarmController | `/api/swarm` | Python AI engine proxy (health, signals, orchestrate) |
| BacktestController | `/api/backtest` | Strategy backtesting (rate limited 5/min) |
| IndicatorsController | `/api/indicators` | SMA, RSI, Elliott Wave calculations |
| AlertController | `/api/alerts` | Price/level alert CRUD |
| CompositeAlertController | `/api/composite-alerts` | Multi-condition alert rules |
| MarketDataController | `/api/market-data` | Klines, tickers, funding rates (Binance) |
| PerformanceController | `/api/performance` | Portfolio, daily PnL, metrics |
| TradeSetupController | `/api/trade-setups` | SMC/Elliott Wave setup CRUD + backtest |
| AnalysisController | `/api/analysis` | Multi-timeframe market analysis |
| DailyAnalysisController | `/api/daily-analysis` | Daily market reports |
| EducationController | `/api/education` | Courses, lessons, Dr. Wave AI tutor |
| PredictionController | `/api/predictions` | Prediction games (create, settle) |
| BotBetController | `/api/bot-bets` | Bot betting (create, settle, leaderboard) |
| RoosterWorldController | `/api/rooster-world` | Multiplayer game (leaderboard, rooms) |
| **CopyTradeController** | `/api/copy-trade` | **Copy-trade subscribe/unsubscribe, leaderboard (pro+ gate)** |
| **NotificationPreferenceController** | `/api/settings/notifications` | **Per-channel per-event notification preferences** |
| StripeController | `/api/stripe` | Checkout sessions, subscriptions, webhooks |
| CryptoPaymentController | `/api/crypto-payment` | NOWPayments crypto invoices |
| IyzicoController | `/api/iyzico` | Iyzico Turkish gateway |
| PayTrController | `/api/paytr` | PayTR Turkish gateway |
| WalletController | `/api/wallet` | u2Coin balance, transfer, burn |
| CoinPurchaseController | `/api/coin-purchase` | u2Coin store |
| FundingRateController | `/api/funding-rate` | Perpetual funding rates |
| ReferralController | `/api/referral` | Referral codes, stats, redemption |
| MarketplaceController | `/api/marketplace` | Strategy/indicator templates |
| NewsletterController | `/api/newsletter` | Email subscriptions |
| EmailController | `/api/email` | Verification, password reset (Resend API) |
| TwoFactorController | `/api/2fa` | 2FA setup, verify, disable |

## Copy-Trade System (NEW)
```
POST   /api/copy-trade/subscribe      # Subscribe to leader (isPro gate)
DELETE /api/copy-trade/{id}            # Unsubscribe
GET    /api/copy-trade/subscriptions   # My active subscriptions
GET    /api/copy-trade/leaders         # Public leaderboard (AllowAnonymous)
```
- **Domain**: CopyTradeSubscription (risk_multiplier 0.1-3.0, max_position_size)
- **Domain**: CopyTradeExecution (original_trade_id, slippage, status enum)
- **Tables**: `copy_trade_subscriptions`, `copy_trade_executions` (migration 058)
- **Invariant**: follower != leader, one active subscription per pair

## Notification Preferences (NEW)
```
GET /api/settings/notifications       # Get all preferences + defaults
PUT /api/settings/notifications       # Update preferences
```
- **Channels**: email, telegram, discord, push
- **Events**: trade_opened, trade_closed, signal_fired, drawdown_warning, bot_status, daily_summary, emergency_stop
- **Table**: `notification_preference_details` (migration 059) — extends `notification_preferences` (048)
- Default preferences generated if none exist

## Auth Flow
1. **Signup**: `POST /api/auth/signup` -> email verification -> JWT
2. **Login**: `POST /api/auth/signin` -> JWT access (15min) + refresh cookie (30 days)
3. **2FA** (if enabled): temp JWT -> TOTP verify -> full JWT
4. **Refresh**: `POST /api/auth/refresh` with HttpOnly cookie
5. **JWT delivery**: `Authorization: Bearer <token>` OR `access_token` cookie
6. **Key rotation**: Primary + previous key supported for grace period

**Roles**: `user`, `premium`, `admin`
**Lockout**: 5 failed attempts -> 15 min lockout
**Plan gate**: `_repo.GetEntitlementAsync(userId)` returns `(planCode, maxIndicators, maxBacktestsPerDay)`

## Rate Limiting (.NET 9 built-in)
| Policy | Limit |
|--------|-------|
| `auth` | 20 req/min |
| `password-reset` | 3 req/hour |
| `ai-chat` | 10 req/min |
| `backtest` | 5 req/min |
| Authenticated (global) | 300 req/min per userId |
| Anonymous (global) | 60 req/min per IP |

## Database (PostgreSQL — Direct SQL via Npgsql)
```csharp
// Access pattern (NOT EF Core — direct SQL for performance):
var cmd = dataSource.CreateCommand("SELECT id, name FROM table WHERE user_id = $1");
cmd.Parameters.AddWithValue(userId);
using var reader = await cmd.ExecuteReaderAsync(ct);
```
**Migrations**: 59 files in `database/postgres/` (auto-run via `MigrationRunner` on startup, skipped in Testing env)
**Key tables**: `app_user`, `sessions`, `subscriptions`, `refresh_tokens`, `audit_log`, `alerts`, `predictions`, `bot_bets`, `wallet_u2coin`, `wallet_transactions`, `copy_trade_subscriptions`, `copy_trade_executions`, `notification_preferences`, `notification_preference_details`

## Middleware Pipeline Order
```
ExceptionHandler -> SecurityHeaders -> CORS -> WebSockets ->
Authentication -> CSRF -> Authorization -> RateLimiter -> Controllers
```

## CORS Whitelist
```
https://u2algo.com, https://www.u2algo.com
https://ualgotrade.com, https://www.ualgotrade.com
https://school.u2algo.com, https://games.u2algo.com
http://localhost:3000, :3001, :3002 (dev)
```

## Security Headers
- HSTS: `max-age=63072000; includeSubDomains`
- CSP: nonce-based (no unsafe-inline)
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- Referrer-Policy: origin-when-cross-origin

## Key Rules
- **NEVER break existing endpoints** — always backward compatible
- **No breaking changes** to request/response contracts without frontend coordination
- **Direct SQL** via Npgsql (not EF Core) — explicit, no ORM magic
- **AES-256-GCM** for TOTP secrets — never store plaintext
- **Audit log** all state-changing operations
- **CSRF token** validated on POST/PATCH/DELETE
- **Rate limit** all public endpoints
- u2Coin is virtual — always "sanal para" / "oyun parasi"
- **Testing env**: `Program.cs` skips DB migrations when `ASPNETCORE_ENVIRONMENT=Testing`

## Trading Safety (KRITIK)
- Kill switch: DB-persisted, survives process restart
- Max risk per trade: 2%
- Max exposure per asset: 25%
- Kill switch triggers at 15% drawdown
- All bot operations logged to audit table
- Order seal: one-time placement, no re-create
- Reconciler: alert-only on missing sealed orders (no auto-replace)

## Payment Integrations
| Provider | Controller | Use Case |
|----------|------------|----------|
| Stripe | StripeController | International (cards, subscriptions) |
| PayTR | PayTrController | Turkey domestic (credit card, bank) |
| Iyzico | IyzicoController | Turkey alternative |
| NOWPayments | CryptoPaymentController | USDT/crypto |

## WebSocket
- **Endpoint**: `/ws/swarm` (native WebSocket, not SignalR)
- **SwarmBroadcastService**: Background service polls AI engine every 5s, broadcasts to clients
- **Events**: agent status, signals, consensus votes

## AI Integration
| Service | Provider | Purpose |
|---------|----------|---------|
| AnthropicService | Claude | Trading chat (streaming), TradingExpert |
| GeminiService | Google | Fallback AI |
| AiSidecarClient | Python (localhost:8000) | Agent swarm, orchestration, signals |
| TradingExpertService | Claude | SMC + Elliott Wave specialist (age-group aware) |

## Environment Variables
```bash
# Critical (startup fails without):
DATABASE_URL=postgresql://user:pass@host:5432/db
Auth__SigningKey=min_32_chars_jwt_hmac_key
MASTER_ENCRYPTION_KEY=base64_32_byte_aes_key

# Important (prod):
PORT=8080
Stripe:SecretKey=sk_live_...
Stripe:WebhookSecret=whsec_...
SENTRY_DSN=https://...
Anthropic:ApiKey=sk-ant-...

# Optional:
Telegram:BotToken=123456:ABC...
Telegram:ChatId=...
AiEngine:BaseUrl=http://localhost:8000
ADMIN_SEED_EMAIL=admin@u2algo.com
```

## Testing
```bash
dotnet test src/FinancePlatform.Tests              # All 27 test files (186 tests)
dotnet test --filter "FullyQualifiedName~E2E"      # E2E integration tests (30 tests)
dotnet test --filter "FullyQualifiedName~Auth"     # Filter by name
dotnet test /p:CollectCoverage=true                # With coverage
```
**Stack**: xUnit 2.9.3 + Moq 4.20.72 + FluentAssertions 8.0.1 + coverlet + **Microsoft.AspNetCore.Mvc.Testing 9.0.3**

### E2E Test Infrastructure
- `CustomWebApplicationFactory` boots real ASP.NET pipeline with **"Testing" environment**
- Skips DB migrations, wallet init, and hosted services (Sentry, SwarmBroadcast, settlements)
- Uses fake NpgsqlDataSource connection string (never connects)
- `InternalsVisibleTo` from API project allows `WebApplicationFactory<Program>`
- `Program.cs` includes `public partial class Program { }` for test access

### Test Categories
| Category | Files | Scope |
|----------|-------|-------|
| Auth | 4 | Cookie, refresh token, 2FA, password |
| Controllers | 4 | Account, Admin, Auth, Stripe |
| Middleware | 4 | CSRF, exception handler, security headers |
| Security | 1 | AES-256-GCM encryption |
| Services | 6 | Alert, BotBet, FundingRate, Prediction, Stripe, Wallet |
| Validators | 3 | Backtest, Game, SignUp |
| **E2E** | **5** | **Health, Auth flow, CopyTrade, NotificationPrefs** |

## Health Checks
```
GET /health/live   -> 200 (always, liveness probe)
GET /health/ready  -> 200 (DB connectivity check, requires admin role)
GET /health        -> 301 redirect to /health/live
GET /metrics       -> Prometheus scrape endpoint (requires admin role)
```

## Domain Models (14)
AgentModels, AlertModels, BacktestModels, **CopyTradeModels**, CryptoModels, EducationModels, ElliottWaveModels, MarketplaceModels, MarketStructureModels, **NotificationModels**, RoosterWorldModels, SupportResistanceModels, TechnicalIndicatorModels, TradeSetupModels

## Application Interfaces (14)
IAgentSwarmService, IBacktestEngineService, IConfluenceService, **ICopyTradeService**, ICryptoService, IElliottWaveService, IMarketDataProvider, IMarketStructureService, **INotificationPreferenceService**, IRsiService, ISignalGeneratorService, ISmaService, ISupportResistanceService, ITradeSimulatorService

## Adding a New Controller
1. Create `Controllers/MyController.cs` with `[ApiController]`, `[Route("api/myresource")]`
2. Add domain models in `Domain/Models/MyModels.cs` (zero dependencies)
3. Add service interface in `Application/Interfaces/IMyService.cs`
4. Implement in `API/Services/` or `Infrastructure/Services/`
5. Register in `Program.cs`: `builder.Services.AddScoped<IMyService, MyService>()`
6. Add validators in `Validators/`
7. Add migration SQL in `database/postgres/NNN_description.sql`
8. Add E2E test in `Tests/E2E/MyTests.cs` using `CustomWebApplicationFactory`
9. Run `dotnet test` — all 186+ tests must pass

## DOKUNMA (Baska terminal'in sorumlulugunda)
- `frontend/` → FRONTEND terminal'i
- `ai-engine/` → AI-ENGINE terminal'i
- `games/` → GAMES terminal'i
- `school/` → SCHOOL terminal'i
- `office/` → Supervisor sistemi
