# u2Algo Backend — .NET 9 C# Finance Platform API

## Quick Start
```bash
dotnet restore                                     # Install dependencies
dotnet build                                       # Build solution
dotnet run --project src/FinancePlatform.API       # Run API (http://localhost:8080)
dotnet test src/FinancePlatform.Tests              # Run tests (22 xUnit files)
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
- **Deploy**: Railway (Docker multi-stage)

## Solution Structure (Clean Architecture)
```
FinancePlatform.sln
src/
  FinancePlatform.API/               # Web API layer
    Controllers/                     # 30 REST controllers
    Services/                        # 30+ business logic services
    Auth/                            # JWT, 2FA, password hashing, session management
      AuthService.cs                 # SignUp, Login, password verification, lockout
      JwtTokenService.cs             # Generate/validate JWT, key rotation
      TwoFactorService.cs            # TOTP (RFC 6238, Otp.NET)
      PostgresAuthRepository.cs      # User/session/subscription persistence
    Middleware/
      ExceptionHandlerMiddleware.cs  # Global error → 400/500 + Sentry
      SecurityHeadersMiddleware.cs   # HSTS, CSP, X-Frame-Options
      CsrfMiddleware.cs             # CSRF token validation
      AuditMiddleware.cs            # Log all requests to audit_log table
    Filters/                         # [Authorize], [ResourceOwner]
    Hubs/
      SwarmHub.cs                    # WebSocket /ws/swarm (agent status broadcast)
    Validators/                      # FluentValidation rules
    Helpers/                         # DB migration runner, webhooks, CSRF
    Program.cs                       # Startup: DI, middleware pipeline, config

  FinancePlatform.Application/       # Interfaces only (abstractions)
    Interfaces/                      # 12 service interfaces

  FinancePlatform.Domain/            # Domain models (zero external deps)
    Models/                          # AgentModels, BacktestModels, CryptoModels, etc.

  FinancePlatform.Infrastructure/    # Data access & external integrations
    Services/                        # Backtest engine, market data, crypto, trades
    Indicators/                      # RSI, SMA, Elliott Wave, S/R, Market Structure
    Security/
      EncryptionService.cs           # AES-256-GCM for TOTP secrets

  FinancePlatform.Tests/             # 22 xUnit test files
    Auth/, Controllers/, Middleware/, Security/, Services/, Validators/

database/postgres/                   # 57 SQL migration files (~2,900 lines)
```

## Controllers (30)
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

## Auth Flow
1. **Signup**: `POST /api/auth/signup` → email verification → JWT
2. **Login**: `POST /api/auth/login` → JWT access (15min) + refresh cookie (30 days)
3. **2FA** (if enabled): temp JWT → TOTP verify → full JWT
4. **Refresh**: `POST /api/auth/refresh` with HttpOnly cookie
5. **JWT delivery**: `Authorization: Bearer <token>` OR `access_token` cookie
6. **Key rotation**: Primary + previous key supported for grace period

**Roles**: `user`, `premium`, `admin`
**Lockout**: 5 failed attempts → 15 min lockout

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
**Migrations**: 57 files in `database/postgres/` (auto-run via `MigrationRunner` on startup)
**Key tables**: `users`, `sessions`, `subscriptions`, `refresh_tokens`, `audit_log`, `alerts`, `predictions`, `bot_bets`, `wallet_u2coin`, `wallet_transactions`

## Middleware Pipeline Order
```
ExceptionHandler → SecurityHeaders → CORS → WebSockets →
Authentication → CSRF → Audit → Authorization → RateLimiter → Controllers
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

## Trading Safety (KRiTiK)
- Kill switch: DB-persisted, survives process restart
- Max risk per trade: 2%
- Max exposure per asset: 25%
- Kill switch triggers at 15% drawdown
- All bot operations logged to audit table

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
dotnet test src/FinancePlatform.Tests              # All 22 test files
dotnet test --filter "FullyQualifiedName~Auth"     # Filter by name
dotnet test /p:CollectCoverage=true                # With coverage
```
**Stack**: xUnit 2.9.3 + Moq 4.20.72 + FluentAssertions 8.0.1 + coverlet
**Categories**: Auth (4), Controllers (4), Middleware (4), Security (1), Services (5), Validators (4)

## Health Checks
```
GET /health/live   → 200 (always, liveness probe)
GET /health/ready  → 200 (DB connectivity, readiness probe)
GET /metrics       → Prometheus scrape endpoint
```

## Adding a New Controller
1. Create `Controllers/MyController.cs` with `[ApiController]`, `[Route("api/myresource")]`
2. Add service interface in `Application/Interfaces/`
3. Implement in `API/Services/` or `Infrastructure/Services/`
4. Register in `Program.cs`: `builder.Services.AddScoped<IMyService, MyService>()`
5. Add validators in `Validators/`
6. Add migration SQL in `database/postgres/NNN_description.sql`
