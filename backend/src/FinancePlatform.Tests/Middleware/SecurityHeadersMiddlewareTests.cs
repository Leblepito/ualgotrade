using FinancePlatform.API.Middleware;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;

namespace FinancePlatform.Tests.Middleware;

public class SecurityHeadersMiddlewareTests
{
    private static DefaultHttpContext CreateContext(string environmentName = "Production")
    {
        var context = new DefaultHttpContext();
        var services = new ServiceCollection();
        var env = new TestWebHostEnvironment { EnvironmentName = environmentName };
        services.AddSingleton<IWebHostEnvironment>(env);
        context.RequestServices = services.BuildServiceProvider();
        return context;
    }

    [Fact]
    public async Task AddsAllSecurityHeaders()
    {
        var context = CreateContext("Production");
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);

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
        var context = CreateContext("Development");
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);

        await middleware.InvokeAsync(context);

        context.Response.Headers.ContainsKey("Strict-Transport-Security").Should().BeFalse();
        context.Response.Headers["X-Content-Type-Options"].ToString().Should().Be("nosniff");
    }

    private class TestWebHostEnvironment : IWebHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = "";
        public IFileProvider ContentRootFileProvider { get; set; } = null!;
        public string WebRootPath { get; set; } = "";
        public IFileProvider WebRootFileProvider { get; set; } = null!;
    }
}
