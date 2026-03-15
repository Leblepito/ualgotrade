using FinancePlatform.API.Middleware;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;
using Moq;

namespace FinancePlatform.Tests.Middleware;

public class SecurityHeadersMiddlewareTests
{
    [Fact]
    public async Task AddsAllSecurityHeaders()
    {
        var env = new Mock<IHostEnvironment>();
        env.Setup(e => e.EnvironmentName).Returns("Production");

        var context = new DefaultHttpContext();
        var middleware = new SecurityHeadersMiddleware(
            next: _ => Task.CompletedTask,
            env: env.Object);

        await middleware.InvokeAsync(context);

        var headers = context.Response.Headers;
        headers["X-Content-Type-Options"].ToString().Should().Be("nosniff");
        headers["X-Frame-Options"].ToString().Should().Be("DENY");
        headers["X-XSS-Protection"].ToString().Should().Be("0");
        headers["Referrer-Policy"].ToString().Should().Be("strict-origin-when-cross-origin");
        headers["Permissions-Policy"].ToString().Should().Be("camera=(), microphone=(), geolocation=()");
        headers["Content-Security-Policy"].ToString().Should().Contain("default-src 'self'");
        headers["Content-Security-Policy"].ToString().Should().Contain("frame-ancestors 'none'");
        headers["Strict-Transport-Security"].ToString().Should().Be("max-age=31536000; includeSubDomains");
    }

    [Fact]
    public async Task DoesNotAddHstsInDevelopment()
    {
        var env = new Mock<IHostEnvironment>();
        env.Setup(e => e.EnvironmentName).Returns("Development");

        var context = new DefaultHttpContext();
        var middleware = new SecurityHeadersMiddleware(
            next: _ => Task.CompletedTask,
            env: env.Object);

        await middleware.InvokeAsync(context);

        context.Response.Headers.ContainsKey("Strict-Transport-Security").Should().BeFalse();
        context.Response.Headers["X-Content-Type-Options"].ToString().Should().Be("nosniff");
    }
}
