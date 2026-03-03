# Auth

JWT-based authentication system with refresh tokens, session management, and subscription tiers.

## Key Files

| File | Purpose |
|------|---------|
| `AuthOptions.cs` | JWT configuration (SigningKey, Issuer, Audience, ExpiryMinutes, RefreshTokenDays) |
| `AuthService.cs` | Registration, login, refresh, signout, password hashing (ASP.NET Identity) |
| `JwtTokenService.cs` | JWT token generation — HMAC-SHA256, claims: sub, email, display_name, sid, roles |
| `PostgresAuthRepository.cs` | User CRUD, sessions, roles against PostgreSQL (prefers `DATABASE_PRIVATE_URL`) |
| `AlertRepository.cs` | Price alert and chart drawing persistence |
| `AuthModels.cs` | DbUser, DbSession record types |
| `AuthRequests.cs` | SignUpRequest, SignInRequest DTOs |
| `AuthResponses.cs` | AuthResponse DTO |
| `RefreshToken.cs` | Refresh token generation (32 random bytes) and SHA256 hashing |

## Security

- Password: 12-128 chars, must include lowercase + uppercase + digit + symbol
- Account lockout: 5 failed attempts → 15-minute lockout
- Refresh tokens: HttpOnly + Secure + SameSite=None cookies, 30-day expiry
- Session rotation on every refresh

## Subscription Tiers

- **Free** — Basic market data, limited indicators
- **Pro** — All indicators, backtesting, AI chat
- **Premium** — Agent swarm access, signals, portfolio tracking, marketplace
- **Admin** — Full access (auto-premium, 9999 indicators, 9999 backtests/day)
