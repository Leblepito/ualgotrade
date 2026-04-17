using System;
using System.Net;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;

namespace FinancePlatform.API.Auth;

/// <summary>
/// Abstraction over <see cref="AuthService"/> for testability.
/// </summary>
public interface IAuthService
{
    Task<AuthResponse> SignUpAsync(SignUpRequest request, string? userAgent, IPAddress? ip, HttpResponse response, CancellationToken ct);
    Task<AuthResponse> SignInAsync(SignInRequest request, string? userAgent, IPAddress? ip, HttpResponse response, CancellationToken ct);
    Task<AuthResponse> RefreshAsync(string refreshToken, string? userAgent, IPAddress? ip, HttpResponse response, CancellationToken ct);
    Task SignOutAsync(string refreshToken, HttpResponse response, CancellationToken ct);
    Task SignOutAllAsync(Guid userId, HttpResponse response, CancellationToken ct);
    Task<bool> VerifyEmailAsync(string token, CancellationToken ct);
    Task ResendVerificationEmailAsync(string email, CancellationToken ct);
    Task RequestPasswordResetAsync(string email, CancellationToken ct);
    Task ResetPasswordAsync(string token, string newPassword, CancellationToken ct);
    Task<AuthResponse> CompleteSignInAsync(Guid userId, HttpContext context, CancellationToken ct = default);
}
