# Backend — .NET 9.0 API

The backend is a C# .NET 9.0 Web API serving as the API gateway for the frontend. It handles auth, market data, indicators, backtesting, payments, and proxies AI requests to the Python AI Engine. All services connect to a shared PostgreSQL database, preferring `DATABASE_PRIVATE_URL` for Railway internal networking.

## Key Files

| File | Purpose |
|------|---------|
| `src/FinancePlatform.API/Program.cs` | Application entry point, DI, middleware pipeline, admin seed |
| `src/FinancePlatform.API/appsettings.json` | Configuration (DB, Auth, AI Engine URL, CORS) |
| `FinancePlatform.sln` | .NET solution file |
| `Dockerfile` | .NET 9.0 SDK build + ASP.NET runtime |
| `railway.toml` | Railway deployment config |

## Architecture

```
FinancePlatform.API/          → Controllers, Services, Auth, Program.cs
FinancePlatform.Application/  → Interfaces (abstractions)
FinancePlatform.Domain/       → Domain models
FinancePlatform.Infrastructure/ → Data access, external services
```

## Controllers (21)

| Controller | Path | Purpose |
|-----------|------|---------|
| `AuthController` | `/api/auth/*` | Register, login, refresh, signout (JWT) |
| `AccountController` | `/api/account/*` | User profile, language, display name |
| `IndicatorsController` | `/api/indicators/*` | S/R, Elliott Wave, Market Structure |
| `FundingRateController` | `/api/fundingrate/*` | BTC funding rate data |
| `MarketDataController` | `/api/marketdata/*` | Real-time crypto prices |
| `BacktestController` | `/api/backtest/*` | Strategy backtesting engine |
| `AIController` | `/api/ai/*` | Claude/Gemini AI chat + analysis |
| `AgentSwarmController` | `/api/swarm/*` | AI swarm proxy to Python engine |
| `PerformanceController` | `/api/performance/*` | Portfolio optimization |
| `AlertController` | `/api/alert/*` | Price alerts + chart drawings |
| `CompositeAlertController` | `/api/composite-alerts/*` | Multi-condition alerts |
| `AnalysisController` | `/api/analysis/*` | S/R analysis |
| `DailyAnalysisController` | `/api/daily-analysis/*` | Daily market analysis |
| `TradeSetupController` | `/api/tradesetup/*` | Funding MSB trade setups |
| `MarketplaceController` | `/api/marketplace/*` | Indicator marketplace |
| `EducationController` | `/api/education/*` | Education modules, progress, games |
| `StripeController` | `/api/stripe/*` | Stripe payments + webhooks |
| `PayTrController` | `/api/paytr/*` | PayTR payments (Turkey) |
| `IyzicoController` | `/api/iyzico/*` | iyzico payments (Turkey) |
| `CryptoPaymentController` | `/api/crypto/*` | NOWPayments (USDT) |

## Auth

JWT-based authentication with refresh tokens (HttpOnly cookies). See `Auth/` folder:
- `AuthService.cs` — Registration, login, password hashing (ASP.NET Identity)
- `JwtTokenService.cs` — JWT token generation (HMAC-SHA256)
- `PostgresAuthRepository.cs` — User, session, role persistence
- Password requirements: 12-128 chars, uppercase, lowercase, digit, symbol
- Account lockout after 5 failed attempts (15 min)

## Admin Seed

`AdminSeedService.cs` runs on startup when `ADMIN_SEED_EMAIL` is set — creates admin user with premium subscription.

## Local Development

```bash
cd backend
dotnet restore
dotnet build
dotnet run --project src/FinancePlatform.API
# Runs on http://localhost:8080
# Swagger: http://localhost:8080/swagger
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `PORT` | HTTP port (default: 8080) |
| `DATABASE_PRIVATE_URL` | PostgreSQL private URL (preferred, no egress fees) |
| `DATABASE_URL` | PostgreSQL URL (fallback) |
| `ConnectionStrings__DefaultConnection` | PostgreSQL connection string (Npgsql format) |
| `Auth__SigningKey` | JWT signing key (min 32 chars) |
| `Auth__Issuer` | JWT issuer claim (default: FinancePlatform) |
| `Auth__Audience` | JWT audience claim (default: FinancePlatform) |
| `AiEngine__BaseUrl` | Python AI Engine URL |
| `AI__AnthropicApiKey` | Anthropic API key for Claude |
| `AI__GeminiApiKey` | Gemini API key |
| `Cors__AllowedOrigins__0` | Allowed CORS origin (fallback: u2algo.com + ualgotrade.com) |
| `ADMIN_SEED_EMAIL` | Admin user email (creates on startup) |
| `ADMIN_SEED_PASSWORD` | Admin user password |
| `ADMIN_SEED_NAME` | Admin display name |
