# Controllers

21 ASP.NET Core API controllers — each maps to a REST endpoint group.

## All Controllers

| File | Endpoints | Purpose |
|------|-----------|---------|
| `AuthController.cs` | `/api/auth/*` | Register, login, refresh, signout (JWT) |
| `AccountController.cs` | `/api/account/*` | User profile (me, language, display name) |
| `IndicatorsController.cs` | `/api/indicators/*` | S/R, Elliott Wave, Market Structure |
| `FundingRateController.cs` | `/api/fundingrate/*` | BTC funding rates (current, debug, history) |
| `MarketDataController.cs` | `/api/marketdata/*` | Real-time crypto prices by symbol |
| `BacktestController.cs` | `/api/backtest/*` | Strategy backtesting, top setups, defaults |
| `AIController.cs` | `/api/ai/*` | Claude/Gemini AI chat, expert, analyze |
| `AgentSwarmController.cs` | `/api/swarm/*` | AI swarm health, status, scan, signals, consensus |
| `PerformanceController.cs` | `/api/performance/*` | Portfolio optimization |
| `AlertController.cs` | `/api/alert/*` | Price alerts CRUD + chart drawings |
| `CompositeAlertController.cs` | `/api/composite-alerts/*` | Multi-condition alert rules |
| `AnalysisController.cs` | `/api/analysis/*` | S/R analysis by symbol |
| `DailyAnalysisController.cs` | `/api/daily-analysis/*` | Daily market analysis reports |
| `TradeSetupController.cs` | `/api/tradesetup/*` | Funding MSB trade setups |
| `MarketplaceController.cs` | `/api/marketplace/*` | Indicator marketplace, purchases, reviews |
| `EducationController.cs` | `/api/education/*` | Modules, progress, game scores, leaderboard |
| `StripeController.cs` | `/api/stripe/*` | Stripe checkout, portal, webhooks |
| `PayTrController.cs` | `/api/paytr/*` | PayTR checkout + callback (Turkey) |
| `IyzicoController.cs` | `/api/iyzico/*` | iyzico checkout + callback (Turkey) |
| `CryptoPaymentController.cs` | `/api/crypto/*` | NOWPayments USDT checkout + webhook |
