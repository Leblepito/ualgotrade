using System.Security.Cryptography;

namespace FinancePlatform.API.Middleware;

public class SecurityHeadersMiddleware
{
    private readonly RequestDelegate _next;

    public SecurityHeadersMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        var nonce = Convert.ToBase64String(RandomNumberGenerator.GetBytes(16));
        context.Items["CspNonce"] = nonce;

        var csp = string.Join("; ",
            "default-src 'self'",
            $"script-src 'self' 'nonce-{nonce}' 'unsafe-eval'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: https:",
            "connect-src 'self' wss: https://api.binance.com https://api1.binance.com https://api2.binance.com https://api3.binance.com https://api4.binance.com https://fapi.binance.com https://dapi.binance.com https://data-api.binance.vision https://demo-fapi.binance.com https://demo.binance.com https://testnet.binance.vision https://testnet.binancefuture.com https://api.coingecko.com https://api.u2algo.com https://*.u2algo.com https://*.sentry.io https://*.ingest.sentry.io https://api.stripe.com",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "report-uri /api/csp-report"
        );

        context.Response.Headers["Content-Security-Policy"] = csp;
        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        context.Response.Headers["X-Frame-Options"] = "DENY";
        context.Response.Headers["X-XSS-Protection"] = "0";
        context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        context.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";

        if (!context.RequestServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment())
        {
            context.Response.Headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
        }

        if (context.Request.Path.StartsWithSegments("/api/auth"))
        {
            context.Response.Headers["Cache-Control"] = "no-store";
        }

        await _next(context);
    }
}
