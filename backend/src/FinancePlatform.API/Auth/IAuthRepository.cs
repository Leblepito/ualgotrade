using System;
using System.Collections.Generic;
using System.Net;
using System.Threading;
using System.Threading.Tasks;

namespace FinancePlatform.API.Auth;

/// <summary>
/// Abstraction over <see cref="PostgresAuthRepository"/> for testability.
/// Contains the subset of repository methods used by controllers and services.
/// </summary>
public interface IAuthRepository
{
    Task<DbUser?> FindUserByEmailAsync(string email, CancellationToken ct);
    Task<IReadOnlyList<string>> GetRoleCodesAsync(Guid userId, CancellationToken ct);
    Task<(string planCode, int maxIndicators, int maxBacktestsPerDay)> GetEntitlementAsync(Guid userId, CancellationToken ct);
    Task<Guid> CreateUserAsync(string email, string passwordHash, string? displayName, CancellationToken ct, string preferredLanguage = "en");
    Task UpdatePreferredLanguageAsync(Guid userId, string language, CancellationToken ct);
    Task UpdateDisplayNameAsync(Guid userId, string displayName, CancellationToken ct);
    Task UpdateLoginSuccessAsync(Guid userId, CancellationToken ct);
    Task UpdateLoginFailureAsync(Guid userId, int newFailedAttempts, DateTimeOffset? lockedUntil, CancellationToken ct);
    Task<(DbSession? session, DbUser? user)> FindSessionByRefreshHashAsync(string refreshTokenHash, CancellationToken ct);
    Task<Guid> CreateSessionAsync(Guid userId, string refreshTokenHash, DateTimeOffset expiresAt, string? userAgent, IPAddress? ip, CancellationToken ct);
    Task RevokeSessionAsync(Guid sessionId, CancellationToken ct);
    Task<Guid> RotateSessionAsync(Guid oldSessionId, Guid userId, string newRefreshTokenHash, DateTimeOffset expiresAt, string? userAgent, IPAddress? ip, CancellationToken ct);
    Task RevokeAllSessionsForUserAsync(Guid userId, CancellationToken ct);
    Task CreateEmailVerificationTokenAsync(Guid userId, string tokenHash, DateTimeOffset expiresAt, CancellationToken ct);
    Task<(Guid userId, bool alreadyConsumed)?> ConsumeEmailVerificationTokenAsync(string tokenHash, CancellationToken ct);
    Task CreatePasswordResetTokenAsync(Guid userId, string tokenHash, DateTimeOffset expiresAt, CancellationToken ct);
    Task<(Guid userId, bool alreadyConsumed)?> ConsumePasswordResetTokenAsync(string tokenHash, CancellationToken ct);
    Task UpdatePasswordHashAsync(Guid userId, string passwordHash, CancellationToken ct);
}
