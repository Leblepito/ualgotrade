# Services

Backend service implementations for AI, payments, alerts, and external integrations.

## AI & Trading

| File | Purpose |
|------|---------|
| `AiSidecarClient.cs` | HTTP proxy to Python AI Engine — swarm status, signals, orchestration |
| `AnthropicService.cs` | Claude AI integration (implements `IAIAgentService`) |
| `GeminiService.cs` | Gemini AI integration |
| `TradingExpertService.cs` | SMC + Elliott Wave trading expert (age-group aware) |
| `IAIAgentService.cs` | AI agent service interface |

## Market Data

| File | Purpose |
|------|---------|
| `FundingRateService.cs` | Cryptocurrency funding rate data aggregation |
| `CoinalyzeFundingScraper.cs` | Funding rate data scraping from Coinalyze |
| `FundingMsbSetupService.cs` | Funding + Market Structure Break setup detection |

## Notifications

| File | Purpose |
|------|---------|
| `TelegramSignalService.cs` | Telegram bot notifications for trading signals |
| `TelegramOptions.cs` | Telegram bot token and chat ID configuration |

## Payments

| File | Purpose |
|------|---------|
| `StripeService.cs` / `StripeOptions.cs` | Stripe subscription payments |
| `PayTrService.cs` / `PayTrOptions.cs` | PayTR payments (Turkey) |
| `IyzicoService.cs` / `IyzicoOptions.cs` | iyzico payments (Turkey) |
| `NowPaymentsService.cs` / `NowPaymentsOptions.cs` | NOWPayments (USDT crypto) |

## Background Services

| File | Purpose |
|------|---------|
| `AlertBackgroundService.cs` | Background price alert monitoring |
| `SwarmBroadcastService.cs` | WebSocket broadcast of swarm data |
| `AdminSeedService.cs` | Admin user seed on startup (when `ADMIN_SEED_EMAIL` is set) |
