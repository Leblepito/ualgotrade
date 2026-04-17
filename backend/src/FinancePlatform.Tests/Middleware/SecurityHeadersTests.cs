using Xunit;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.FileProviders;
using FinancePlatform.API.Middleware;

namespace FinancePlatform.Tests.Middleware;

public class SecurityHeadersTests
{
    private static DefaultHttpContext CreateContext(bool isDev = true)
    {
        var context = new DefaultHttpContext();
        var services = new ServiceCollection();
        var env = new TestWebHostEnvironment { EnvironmentName = isDev ? "Development" : "Production" };
        services.AddSingleton<IWebHostEnvironment>(env);
        context.RequestServices = services.BuildServiceProvider();
        return context;
    }

    [Fact]
    public async Task CSP_ContainsNonce_NotUnsafeInline()
    {
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);
        var context = CreateContext();

        await middleware.InvokeAsync(context);

        var csp = context.Response.Headers["Content-Security-Policy"].ToString();
        csp.Should().Contain("nonce-");
        // script-src must not use unsafe-inline — only style-src permits it
        var scriptSrc = csp.Split(';')
            .Select(d => d.Trim())
            .FirstOrDefault(d => d.StartsWith("script-src")) ?? "";
        scriptSrc.Should().NotContain("'unsafe-inline'");
    }

    [Fact]
    public async Task Headers_ContainFrameAncestorsNone()
    {
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);
        var context = CreateContext();

        await middleware.InvokeAsync(context);

        var csp = context.Response.Headers["Content-Security-Policy"].ToString();
        csp.Should().Contain("frame-ancestors 'none'");
    }

    [Fact]
    public async Task AuthEndpoint_HasNoCacheHeader()
    {
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);
        var context = CreateContext();
        context.Request.Path = "/api/auth/signin";

        await middleware.InvokeAsync(context);

        context.Response.Headers["Cache-Control"].ToString().Should().Be("no-store");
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
