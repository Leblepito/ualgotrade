using FinancePlatform.API.Services;

namespace FinancePlatform.API.Middleware;

public class AuditMiddleware
{
    private readonly RequestDelegate _next;

    public AuditMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context, IAuditService audit)
    {
        await _next(context);

        if (!context.Request.Path.StartsWithSegments("/api/auth")) return;

        var userId = context.User.FindFirst("sub")?.Value;
        var ip = context.Connection.RemoteIpAddress?.ToString();
        var ua = context.Request.Headers.UserAgent.FirstOrDefault();

        var action = (context.Request.Path.Value?.ToLower(), context.Response.StatusCode) switch
        {
            ("/api/auth/signin", 200) => "login",
            ("/api/auth/signin", >= 400) => "login_failed",
            ("/api/auth/signup", 200) => "signup",
            ("/api/auth/signout", _) => "logout",
            ("/api/auth/refresh", 200) => "token_refresh",
            ("/api/auth/2fa/validate", 200) => "2fa_validated",
            ("/api/auth/2fa/validate", >= 400) => "2fa_failed",
            _ => null,
        };

        if (action != null)
        {
            await audit.LogAsync(
                userId != null ? Guid.Parse(userId) : null,
                action, "user", userId, ip, ua);
        }
    }
}
