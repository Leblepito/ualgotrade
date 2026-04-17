using System.Security.Cryptography;

namespace FinancePlatform.API.Middleware;

public class CsrfMiddleware
{
    private readonly RequestDelegate _next;
    private static readonly HashSet<string> SafeMethods = new(StringComparer.OrdinalIgnoreCase)
        { "GET", "HEAD", "OPTIONS" };

    // Endpoints that accept credentials but cannot have a valid CSRF token yet
    private static readonly HashSet<string> CsrfExemptPaths = new(StringComparer.OrdinalIgnoreCase)
        { "/api/auth/signin", "/api/auth/signup", "/api/auth/2fa/validate", "/api/auth/2fa/backup-validate" };

    public CsrfMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        if (SafeMethods.Contains(context.Request.Method))
        {
            await _next(context);
            return;
        }

        // Skip CSRF for auth endpoints where no valid CSRF token can exist yet
        var path = context.Request.Path.Value ?? "";
        if (CsrfExemptPaths.Contains(path))
        {
            await _next(context);
            return;
        }

        // Skip CSRF for endpoints that don't use cookie auth
        // Check BOTH access_token and refresh_token — refresh/signout use refresh cookie
        if (!context.Request.Cookies.ContainsKey("access_token")
            && !context.Request.Cookies.ContainsKey("refresh_token"))
        {
            await _next(context);
            return;
        }

        var cookieToken = context.Request.Cookies["csrf_token"];
        var headerToken = context.Request.Headers["X-CSRF-Token"].FirstOrDefault();

        if (string.IsNullOrEmpty(cookieToken) || string.IsNullOrEmpty(headerToken)
            || !CryptographicOperations.FixedTimeEquals(
                System.Text.Encoding.UTF8.GetBytes(cookieToken),
                System.Text.Encoding.UTF8.GetBytes(headerToken)))
        {
            context.Response.StatusCode = 403;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"CSRF token mismatch\"}");
            return;
        }

        await _next(context);
    }

    public static string GenerateCsrfToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Convert.ToHexStringLower(bytes);
    }

    public static void SetCsrfCookie(HttpResponse response, string token)
    {
        response.Cookies.Append("csrf_token", token, new CookieOptions
        {
            HttpOnly = false,  // JS needs to read it
            Secure = true,
            SameSite = SameSiteMode.None,
            Path = "/",
        });
    }
}
